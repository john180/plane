/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { createInstance } from "i18next";
import { initReactI18next } from "react-i18next";
import ICU from "i18next-icu";
import resourcesToBackend from "i18next-resources-to-backend";
import { FALLBACK_LANGUAGE, LANGUAGE_BY_TAG } from "../constants/language";
import { NAMESPACES, DEFAULT_NAMESPACE } from "../constants/namespaces";
import enBlocks from "../locales/en/blocks.json";
import enEditorUi from "../locales/en/editor-ui.json";
import zhCnBlocks from "../locales/zh-CN/blocks.json";
import zhCnEditorUi from "../locales/zh-CN/editor-ui.json";
import { getInitialLanguage } from "./language-detector";

import type { i18n as I18nInstance } from "i18next";
import type { TNamespace } from "../constants/namespaces";
import type { TLanguage } from "../types";

type TIntlMessageFormatCtor = new (
  message: string,
  locales?: string | string[],
  overrideFormats?: unknown,
  opts?: { ignoreTag?: boolean }
) => { format: (values?: Record<string, unknown>) => unknown };

function unwrapIntlMessageFormat(value: unknown): TIntlMessageFormatCtor | null {
  if (typeof value === "function") return value as TIntlMessageFormatCtor;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (typeof record.default === "function") return record.default as TIntlMessageFormatCtor;
    if (typeof record.IntlMessageFormat === "function") return record.IntlMessageFormat as TIntlMessageFormatCtor;
  }
  return null;
}

export const i18nInstance: I18nInstance = createInstance();

const icuFallbackCache = new Map<string, InstanceType<TIntlMessageFormatCtor>>();

const icuPlugin = new ICU({
  parseErrorHandler: (_err, key, res, options) => {
    if (typeof res !== "string") return res;
    const rawIntlMessageFormat = (i18nInstance as unknown as { IntlMessageFormat?: unknown }).IntlMessageFormat;
    // Only engage fallback when Node ESM CJS-interop left IntlMessageFormat as a namespace object
    if (typeof rawIntlMessageFormat === "function") return res;
    const IntlMessageFormatCtor = unwrapIntlMessageFormat(rawIntlMessageFormat);
    if (!IntlMessageFormatCtor) return res;
    try {
      const lng = LANGUAGE_BY_TAG.get(i18nInstance.language) ?? FALLBACK_LANGUAGE;
      const cacheKey = `${lng}\0${key}\0${res}`;
      let formatter = icuFallbackCache.get(cacheKey);
      if (!formatter) {
        formatter = new IntlMessageFormatCtor(res, lng, undefined, { ignoreTag: true });
        icuFallbackCache.set(cacheKey, formatter);
      }
      return formatter.format(options as Record<string, unknown> | undefined) as string;
    } catch {
      return res;
    }
  },
});

const loadLocaleResource = (language: string, namespace: string) => {
  const resolvedLanguage = LANGUAGE_BY_TAG.get(language) ?? FALLBACK_LANGUAGE;
  return import(`../locales/${resolvedLanguage}/${namespace}.json`);
};

i18nInstance.use(icuPlugin).use(initReactI18next).use(resourcesToBackend(loadLocaleResource));

const initialLng = getInitialLanguage();

export const initPromise = i18nInstance
  .init({
    lng: initialLng,
    fallbackLng: FALLBACK_LANGUAGE,
    supportedLngs: [...LANGUAGE_BY_TAG.keys()],
    ns: NAMESPACES,
    defaultNS: DEFAULT_NAMESPACE,
    // fallbackNS ensures all namespaces are searched for any key, so components
    // don't need to pass NAMESPACES to useTranslation (which triggers re-render cascades).
    fallbackNS: NAMESPACES.filter((ns) => ns !== DEFAULT_NAMESPACE),
    // Pre-bundle shared UI package namespaces (blocks, editor-ui) so imperative
    // translate() calls and ICU formatting work synchronously before async backend loads.
    resources: {
      en: {
        blocks: enBlocks,
        "editor-ui": enEditorUi,
      },
      "zh-CN": {
        blocks: zhCnBlocks,
        "editor-ui": zhCnEditorUi,
      },
    },
    initAsync: false,
    partialBundledLanguages: true,
    keySeparator: ".",
    nsSeparator: false,
    interpolation: { escapeValue: false },
    returnNull: false,
    returnEmptyString: false,
    // Pinned explicitly even though it's the default — i18next-icu intercepts the
    // format pipeline and returns raw objects regardless of this flag, so the runtime
    // guard in useTranslation is what actually prevents React crashes. Documenting
    // intent here so this isn't accidentally flipped.
    returnObjects: false,
    react: { useSuspense: false },
  })
  // Eagerly pre-load all namespaces for the initial language so they're cached
  // before any component renders. This prevents the re-render cascade that occurs
  // when react-i18next triggers concurrent async loads for unloaded namespaces.
  .then(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = LANGUAGE_BY_TAG.get(i18nInstance.language) ?? FALLBACK_LANGUAGE;
    }

    return i18nInstance.loadNamespaces(NAMESPACES);
  });

const inFlightNamespaceLoads = new Map<string, Promise<void>>();

/**
 * Loads a single `(lng, namespace)` resource bundle into `i18nInstance` without
 * changing the active language or preloading unrelated namespaces.
 */
export async function loadLanguageNamespace(lng: TLanguage, namespace: TNamespace): Promise<void> {
  await initPromise;
  const resolvedLanguage = LANGUAGE_BY_TAG.get(lng) ?? FALLBACK_LANGUAGE;
  if (i18nInstance.hasResourceBundle(resolvedLanguage, namespace)) return;

  const cacheKey = `${resolvedLanguage}:${namespace}`;
  const existingLoad = inFlightNamespaceLoads.get(cacheKey);
  if (existingLoad) return existingLoad;

  const loadPromise = (async () => {
    const mod = (await loadLocaleResource(resolvedLanguage, namespace)) as {
      default?: Record<string, unknown>;
    };
    const bundle = mod.default ?? mod;
    i18nInstance.addResourceBundle(resolvedLanguage, namespace, bundle, true, false);
  })().finally(() => {
    inFlightNamespaceLoads.delete(cacheKey);
  });

  inFlightNamespaceLoads.set(cacheKey, loadPromise);
  return loadPromise;
}
