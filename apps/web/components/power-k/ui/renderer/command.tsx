/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import React, { useEffect, useState } from "react";
import { Command } from "cmdk";
// plane imports
import { i18nInstance, loadLanguageNamespace, useTranslation } from "@plane/i18n";
import type { TLanguage, TNamespace } from "@plane/i18n";
// local imports
import type { TPowerKCommandConfig, TPowerKCommandGroup, TPowerKContext } from "../../core/types";
import { PowerKModalCommandItem } from "../modal/command-item";
import { CONTEXT_ENTITY_MAP } from "../pages/context-based";
import { getPowerKCommandKeywords as buildPowerKCommandKeywords } from "./bilingual-search";
import { POWER_K_GROUP_PRIORITY, POWER_K_GROUP_I18N_TITLES } from "./shared";

const BILINGUAL_SEARCH_LANGUAGES: readonly TLanguage[] = ["en", "zh-CN"];
const COMMAND_SEARCH_NAMESPACE: TNamespace = "power-k";

const hasBilingualNamespace = (namespace: TNamespace): boolean =>
  BILINGUAL_SEARCH_LANGUAGES.every((lng) => i18nInstance.hasResourceBundle(lng, namespace));

/**
 * Ensures the single required `namespace` is loaded for bilingual (`en` + `zh-CN`)
 * Power K search without switching active language or preloading unrelated namespaces.
 */
export function usePowerKBilingualNamespace(namespace: TNamespace): boolean {
  const [, setLoadedNamespace] = useState<string | null>(() => (hasBilingualNamespace(namespace) ? namespace : null));
  const isReady = hasBilingualNamespace(namespace);

  useEffect(() => {
    if (hasBilingualNamespace(namespace)) return;
    let isCancelled = false;
    void (async () => {
      try {
        await Promise.all(
          BILINGUAL_SEARCH_LANGUAGES.filter((lng) => !i18nInstance.hasResourceBundle(lng, namespace)).map((lng) =>
            loadLanguageNamespace(lng, namespace)
          )
        );
        if (!isCancelled) {
          setLoadedNamespace(namespace);
        }
      } catch {
        // Non-blocking: active-language and extra keyword search remain available
      }
    })();
    return () => {
      isCancelled = true;
    };
  }, [namespace]);

  return isReady;
}

type Props = {
  commands: TPowerKCommandConfig[];
  context: TPowerKContext;
  onCommandSelect: (command: TPowerKCommandConfig) => void;
};

export const getPowerKCommandKeywords = (
  i18nTitle: string,
  translatedTitle: string,
  extraKeywords?: string[]
): string[] =>
  buildPowerKCommandKeywords(i18nTitle, translatedTitle, extraKeywords, (key, options) => {
    const targetLng = options?.lng;
    if (targetLng) {
      // Avoid calling t(key, { lng }) before the target language bundle is loaded;
      // otherwise i18next falls back to English and i18next-icu caches the English
      // fallback under the target language's cache key permanently.
      if (!i18nInstance.exists(key, { lng: targetLng, fallbackLng: false })) {
        return "";
      }
      return i18nInstance.t(key, { lng: targetLng, fallbackLng: false });
    }
    return i18nInstance.t(key);
  });

export function CommandRenderer(props: Props) {
  const { commands, context, onCommandSelect } = props;
  // derived values
  const { activeContext } = context;
  // translation
  const { t } = useTranslation();
  usePowerKBilingualNamespace(COMMAND_SEARCH_NAMESPACE);
  // Translated once here rather than per badge, so rows don't each subscribe to i18n
  const keySequenceSeparator = t("power_k.shortcuts_modal.sequence_separator");

  const commandsByGroup = commands.reduce(
    (acc, command) => {
      const group = command.group || "general";
      if (!acc[group]) acc[group] = [];
      acc[group].push(command);
      return acc;
    },
    {} as Record<TPowerKCommandGroup, TPowerKCommandConfig[]>
  );

  // oxlint-disable-next-line unicorn/no-array-sort
  const sortedGroups = Object.keys(commandsByGroup).sort((a, b) => {
    const aPriority = POWER_K_GROUP_PRIORITY[a as TPowerKCommandGroup];
    const bPriority = POWER_K_GROUP_PRIORITY[b as TPowerKCommandGroup];
    return aPriority - bPriority;
  }) as TPowerKCommandGroup[];

  return (
    <>
      {sortedGroups.map((groupKey) => {
        const groupCommands = commandsByGroup[groupKey];
        if (!groupCommands || groupCommands.length === 0) return null;

        const title =
          groupKey === "contextual" && activeContext
            ? t(CONTEXT_ENTITY_MAP[activeContext].i18n_title)
            : t(POWER_K_GROUP_I18N_TITLES[groupKey]);

        return (
          <Command.Group key={groupKey} heading={title}>
            {groupCommands.map((command) => {
              const translatedTitle = t(command.i18n_title);
              return (
                <PowerKModalCommandItem
                  key={command.id}
                  icon={command.icon}
                  iconNode={command.iconNode}
                  label={translatedTitle}
                  keywords={getPowerKCommandKeywords(command.i18n_title, translatedTitle, command.keywords)}
                  keySequence={command.keySequence}
                  keySequenceSeparator={keySequenceSeparator}
                  shortcut={command.shortcut || command.modifierShortcut}
                  onSelect={() => onCommandSelect(command)}
                />
              );
            })}
          </Command.Group>
        );
      })}
    </>
  );
}
