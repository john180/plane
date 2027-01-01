/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import React from "react";
import { useTranslation } from "@plane/i18n";
import { LUCIDE_ICONS_LIST } from "../lucide-icons";
import { getLucideIconAliasKey, getLucideIconLabelKey, matchesIconQuery } from "./icon-i18n";

type LucideIconsListProps = {
  onChange: (value: { name: string; color: string }) => void;
  activeColor: string;
  query: string;
};

export function LucideIconsList(props: LucideIconsListProps) {
  const { query, onChange, activeColor } = props;
  const { t } = useTranslation();

  const filteredIcons = LUCIDE_ICONS_LIST.reduce<Array<{ icon: (typeof LUCIDE_ICONS_LIST)[number]; label: string }>>(
    (acc, icon) => {
      const label = t(getLucideIconLabelKey(icon.name));
      const aliasKey = getLucideIconAliasKey(icon.name);
      const searchAliases = aliasKey ? t(aliasKey) : undefined;
      if (matchesIconQuery(icon.name, label, query, searchAliases)) {
        acc.push({ icon, label });
      }
      return acc;
    },
    []
  );

  return (
    <>
      {filteredIcons.map(({ icon, label }) => (
        <button
          key={icon.name}
          type="button"
          aria-label={label}
          className="grid h-9 w-9 place-items-center rounded-sm text-body-md-regular select-none hover:bg-layer-1"
          onClick={() => {
            onChange({
              name: icon.name,
              color: activeColor,
            });
          }}
        >
          <icon.element aria-hidden="true" style={{ color: activeColor }} className="size-4" />
        </button>
      ))}
    </>
  );
}
