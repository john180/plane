/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import enTimezone from "../locales/en/timezone.json";
import zhCnTimezone from "../locales/zh-CN/timezone.json";

type TTimezoneResource = {
  timezone_selector: {
    utc_search_alias: string;
    search_aliases?: Record<string, string>;
    locations: Record<string, string>;
  };
};

const enResource = enTimezone as TTimezoneResource;
const zhCnResource = zhCnTimezone as TTimezoneResource;

const ALIAS_SPLIT_REGEX = /[,、]+/;

const splitAliasTokens = (value: string | undefined): string[] => {
  if (!value) return [];
  return value
    .split(ALIAS_SPLIT_REGEX)
    .map((token) => token.trim())
    .filter(Boolean);
};

const dedupeTokens = (tokens: Array<string | undefined>): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const token of tokens) {
    const trimmed = token?.trim();
    if (!trimmed) continue;
    const normalized = trimmed.toLowerCase();
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(trimmed);
  }

  return result;
};

const TIMEZONE_SEARCH_ALIASES_BY_LOCATION_KEY: ReadonlyMap<string, readonly string[]> = (() => {
  const index = new Map<string, readonly string[]>();
  const enLocations = enResource.timezone_selector.locations;
  const zhLocations = zhCnResource.timezone_selector.locations;
  const enAliases = enResource.timezone_selector.search_aliases ?? {};
  const zhAliases = zhCnResource.timezone_selector.search_aliases ?? {};

  const locationKeys = new Set([...Object.keys(enLocations), ...Object.keys(zhLocations)]);

  for (const locationKey of locationKeys) {
    const tokens: Array<string | undefined> = [
      enLocations[locationKey],
      zhLocations[locationKey],
      ...splitAliasTokens(enAliases[locationKey]),
      ...splitAliasTokens(zhAliases[locationKey]),
    ];

    if (locationKey === "utc") {
      tokens.push(enResource.timezone_selector.utc_search_alias, zhCnResource.timezone_selector.utc_search_alias);
    }

    index.set(locationKey, dedupeTokens(tokens));
  }

  return index;
})();

const EMPTY_ALIASES: readonly string[] = [];

/**
 * Returns bilingual (English + Simplified Chinese) search aliases derived directly from
 * the single-source-of-truth `timezone` locale files, without invoking `i18next.t` across
 * unloaded languages (which would pollute `i18next-icu`'s cache with English fallbacks).
 */
export function getTimezoneSearchAliases(locationKey: string): readonly string[] {
  return TIMEZONE_SEARCH_ALIASES_BY_LOCATION_KEY.get(locationKey) ?? EMPTY_ALIASES;
}
