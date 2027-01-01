/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TTranslationKeys } from "@plane/i18n";

export const ICON_PICKER_LUCIDE_KEY_PREFIX = "icon_picker.lucide." as const;
export const ICON_PICKER_MATERIAL_KEY_PREFIX = "icon_picker.material." as const;
export const ICON_PICKER_LUCIDE_ALIAS_KEY_PREFIX = "icon_picker.aliases.lucide." as const;
export const ICON_PICKER_MATERIAL_ALIAS_KEY_PREFIX = "icon_picker.aliases.material." as const;

export type TLucideIconLabelKey = Extract<TTranslationKeys, `${typeof ICON_PICKER_LUCIDE_KEY_PREFIX}${string}`>;
export type TMaterialIconLabelKey = Extract<TTranslationKeys, `${typeof ICON_PICKER_MATERIAL_KEY_PREFIX}${string}`>;
export type TLucideIconAliasKey = Extract<TTranslationKeys, `${typeof ICON_PICKER_LUCIDE_ALIAS_KEY_PREFIX}${string}`>;
export type TMaterialIconAliasKey = Extract<
  TTranslationKeys,
  `${typeof ICON_PICKER_MATERIAL_ALIAS_KEY_PREFIX}${string}`
>;

const LUCIDE_ICON_ALIAS_KEYS: Partial<Record<string, TLucideIconAliasKey>> = {
  Activity: "icon_picker.aliases.lucide.Activity",
  Airplay: "icon_picker.aliases.lucide.Airplay",
  Bell: "icon_picker.aliases.lucide.Bell",
  BellOff: "icon_picker.aliases.lucide.BellOff",
  Box: "icon_picker.aliases.lucide.Box",
  Command: "icon_picker.aliases.lucide.Command",
  Cpu: "icon_picker.aliases.lucide.Cpu",
  Delete: "icon_picker.aliases.lucide.Delete",
  Eye: "icon_picker.aliases.lucide.Eye",
  EyeOff: "icon_picker.aliases.lucide.EyeOff",
  Film: "icon_picker.aliases.lucide.Film",
  Flag: "icon_picker.aliases.lucide.Flag",
  Globe: "icon_picker.aliases.lucide.Globe",
  Hash: "icon_picker.aliases.lucide.Hash",
  Heart: "icon_picker.aliases.lucide.Heart",
  Home: "icon_picker.aliases.lucide.Home",
  Info: "icon_picker.aliases.lucide.Info",
  Key: "icon_picker.aliases.lucide.Key",
  LifeBuoy: "icon_picker.aliases.lucide.LifeBuoy",
};

const MATERIAL_ICON_ALIAS_KEYS: Partial<Record<string, TMaterialIconAliasKey>> = {
  home: "icon_picker.aliases.material.home",
  favorite: "icon_picker.aliases.material.favorite",
  apps: "icon_picker.aliases.material.apps",
  key: "icon_picker.aliases.material.key",
  cached: "icon_picker.aliases.material.cached",
  terminal: "icon_picker.aliases.material.terminal",
  close_fullscreen: "icon_picker.aliases.material.close_fullscreen",
  arrow_outward: "icon_picker.aliases.material.arrow_outward",
  output: "icon_picker.aliases.material.output",
  keyboard_command_key: "icon_picker.aliases.material.keyboard_command_key",
  cheer: "icon_picker.aliases.material.cheer",
  genetics: "icon_picker.aliases.material.genetics",
  emoji_food_beverage: "icon_picker.aliases.material.emoji_food_beverage",
  communication: "icon_picker.aliases.material.communication",
  public: "icon_picker.aliases.material.public",
  quiz: "icon_picker.aliases.material.quiz",
  mood: "icon_picker.aliases.material.mood",
  eco: "icon_picker.aliases.material.eco",
};

export function getLucideIconLabelKey(iconName: string): TLucideIconLabelKey {
  return `${ICON_PICKER_LUCIDE_KEY_PREFIX}${iconName}` as TLucideIconLabelKey;
}

export function getMaterialIconLabelKey(iconName: string): TMaterialIconLabelKey {
  return `${ICON_PICKER_MATERIAL_KEY_PREFIX}${iconName}` as TMaterialIconLabelKey;
}

export function getLucideIconAliasKey(iconName: string): TLucideIconAliasKey | undefined {
  return LUCIDE_ICON_ALIAS_KEYS[iconName];
}

export function getMaterialIconAliasKey(iconName: string): TMaterialIconAliasKey | undefined {
  return MATERIAL_ICON_ALIAS_KEYS[iconName];
}

/**
 * Matches a search query against the active locale's localized label, optional
 * comma-separated search aliases, and the raw icon identifier (including
 * word-separated forms), without reading any unloaded locale bundles or
 * polluting the ICU cache.
 */
export function matchesIconQuery(
  rawName: string,
  localizedLabel: string,
  query: string,
  searchAliases?: string
): boolean {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return true;

  if (localizedLabel.toLowerCase().includes(normalizedQuery)) return true;

  if (searchAliases) {
    const matchedAlias = searchAliases.split(",").some((alias) => alias.trim().toLowerCase().includes(normalizedQuery));
    if (matchedAlias) return true;
  }

  const normalizedRawName = rawName.toLowerCase();
  if (normalizedRawName.includes(normalizedQuery)) return true;

  if (normalizedRawName.includes("_") && normalizedRawName.replaceAll("_", " ").includes(normalizedQuery)) {
    return true;
  }

  const spacedCamelCase = rawName.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return spacedCamelCase.includes(normalizedQuery);
}
