/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

export const filterPowerKCommand = (i18nValue: string, search: string, keywords?: string[]): number => {
  if (i18nValue === "no-results") return 1;
  const normalizedSearch = search.trim().toLowerCase();
  if (!normalizedSearch) return 1;
  if (i18nValue.toLowerCase().includes(normalizedSearch)) return 1;
  if (keywords?.some((keyword) => keyword.toLowerCase().includes(normalizedSearch))) return 1;
  return 0;
};

export const getPowerKCommandKeywords = (
  i18nTitle: string,
  translatedTitle: string,
  extraKeywords?: string[],
  translate: (key: string, options?: { lng?: string }) => string = (key) => key
): string[] => {
  const keywordSet = new Set<string>();
  if (translatedTitle) keywordSet.add(translatedTitle);
  const enTitle = translate(i18nTitle, { lng: "en" });
  if (enTitle && enTitle !== i18nTitle) keywordSet.add(enTitle);
  const zhTitle = translate(i18nTitle, { lng: "zh-CN" });
  if (zhTitle && zhTitle !== i18nTitle) keywordSet.add(zhTitle);
  if (extraKeywords) {
    for (const kw of extraKeywords) {
      if (kw) keywordSet.add(kw);
    }
  }
  return Array.from(keywordSet);
};
