/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TTranslationKeys } from "@plane/i18n";

export const ICON_PICKER_LUCIDE_KEY_PREFIX = "icon_picker.lucide." as const;
export const ICON_PICKER_MATERIAL_KEY_PREFIX = "icon_picker.material." as const;

export type TLucideIconLabelKey = Extract<TTranslationKeys, `${typeof ICON_PICKER_LUCIDE_KEY_PREFIX}${string}`>;
export type TMaterialIconLabelKey = Extract<TTranslationKeys, `${typeof ICON_PICKER_MATERIAL_KEY_PREFIX}${string}`>;

export function getLucideIconLabelKey(iconName: string): TLucideIconLabelKey {
  return `${ICON_PICKER_LUCIDE_KEY_PREFIX}${iconName}` as TLucideIconLabelKey;
}

export function getMaterialIconLabelKey(iconName: string): TMaterialIconLabelKey {
  return `${ICON_PICKER_MATERIAL_KEY_PREFIX}${iconName}` as TMaterialIconLabelKey;
}

/**
 * Matches a search query against both the active locale's localized label and the raw
 * icon identifier (including word-separated forms), without reading any unloaded locale
 * bundles or polluting the ICU cache.
 */
export function matchesIconQuery(rawName: string, localizedLabel: string, query: string): boolean {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return true;

  if (localizedLabel.toLowerCase().includes(normalizedQuery)) return true;

  const normalizedRawName = rawName.toLowerCase();
  if (normalizedRawName.includes(normalizedQuery)) return true;

  if (normalizedRawName.includes("_") && normalizedRawName.replaceAll("_", " ").includes(normalizedQuery)) {
    return true;
  }

  const spacedCamelCase = rawName.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return spacedCamelCase.includes(normalizedQuery);
}
