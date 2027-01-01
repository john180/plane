/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import useFontFaceObserver from "use-font-face-observer";
import { useTranslation } from "@plane/i18n";
import { MATERIAL_ICONS_LIST } from "../material-icons";
import { getMaterialIconAliasKey, getMaterialIconLabelKey, matchesIconQuery } from "./icon-i18n";

type MaterialIconListProps = {
  onChange: (value: { name: string; color: string }) => void;
  activeColor: string;
  query: string;
};

export function MaterialIconList(props: MaterialIconListProps) {
  const { query, onChange, activeColor } = props;
  const { t } = useTranslation();

  const filteredIcons = MATERIAL_ICONS_LIST.reduce<
    Array<{ icon: (typeof MATERIAL_ICONS_LIST)[number]; label: string }>
  >((acc, icon) => {
    const label = t(getMaterialIconLabelKey(icon.name));
    const aliasKey = getMaterialIconAliasKey(icon.name);
    const searchAliases = aliasKey ? t(aliasKey) : undefined;
    if (matchesIconQuery(icon.name, label, query, searchAliases)) {
      acc.push({ icon, label });
    }
    return acc;
  }, []);

  const isMaterialSymbolsFontLoaded = useFontFaceObserver([
    {
      family: `Material Symbols Rounded`,
      style: `normal`,
      weight: `normal`,
      stretch: `condensed`,
    },
  ]);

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
          {isMaterialSymbolsFontLoaded ? (
            <span
              aria-hidden="true"
              style={{ color: activeColor }}
              className="material-symbols-rounded text-h4-regular! leading-5!"
            >
              {icon.name}
            </span>
          ) : (
            <span aria-hidden="true" className="size-5 animate-pulse rounded-sm bg-layer-1" />
          )}
        </button>
      ))}
    </>
  );
}
