/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { FALLBACK_LANGUAGE, getMatchingSupportedLanguage, getPreferredLanguage } from "@plane/i18n";
import type { TLanguage } from "@plane/i18n";

interface IAcceptLanguageEntry {
  tag: string;
  q: number;
  index: number;
}

const VALID_Q_VALUE_REGEX = /^(?:0(?:\.\d{1,3})?|1(?:\.0{1,3})?)$/;

const parseQValue = (params: string[]): number | null => {
  if (params.length === 0) return 1;
  if (params.length > 1) return null;

  const param = params[0]?.trim() ?? "";
  const eqIndex = param.indexOf("=");
  if (eqIndex === -1) return null;

  const key = param.slice(0, eqIndex).trim().toLowerCase();
  if (key !== "q") return null;

  const rawQ = param.slice(eqIndex + 1).trim();
  if (!VALID_Q_VALUE_REGEX.test(rawQ)) return null;

  const q = Number(rawQ);
  if (!Number.isFinite(q) || q <= 0 || q > 1) return null;

  return q;
};

export const parseAcceptLanguageHeader = (header: string | null | undefined): string[] => {
  if (!header) return [];

  const entries: IAcceptLanguageEntry[] = [];

  header.split(",").forEach((part: string, index: number) => {
    const [rawTag, ...params] = part.trim().split(";");
    const tag = rawTag?.trim() ?? "";
    if (!tag || tag === "*") return;

    const q = parseQValue(params);
    if (q === null) return;

    entries.push({ tag, q, index });
  });

  return (
    [...entries]
      // oxlint-disable-next-line unicorn/no-array-sort
      .sort((a: IAcceptLanguageEntry, b: IAcceptLanguageEntry) => b.q - a.q || a.index - b.index)
      .map((entry: IAcceptLanguageEntry) => entry.tag)
  );
};

export const resolveRequestLocale = (request?: Request): TLanguage => {
  const acceptLanguage = request?.headers?.get("accept-language");
  return getPreferredLanguage({
    browserLanguages: parseAcceptLanguageHeader(acceptLanguage),
  });
};

export const getClientLocale = (): TLanguage => {
  if (typeof document === "undefined") return FALLBACK_LANGUAGE;
  return getMatchingSupportedLanguage(document.documentElement.lang) ?? FALLBACK_LANGUAGE;
};

export const syncDocumentMeta = ({ title, description }: { title?: string; description?: string }): void => {
  if (typeof document === "undefined") return;

  if (title !== undefined) {
    document.title = title;
    const titleSelectors = ['meta[property="og:title"]', 'meta[name="twitter:title"]'];
    for (const selector of titleSelectors) {
      const metaEl = document.querySelector(selector);
      if (metaEl) metaEl.setAttribute("content", title);
    }
  }

  if (description !== undefined) {
    const selectors = [
      'meta[name="description"]',
      'meta[property="og:description"]',
      'meta[name="twitter:description"]',
    ];
    for (const selector of selectors) {
      const metaEl = document.querySelector(selector);
      if (metaEl) metaEl.setAttribute("content", description);
    }
  }
};
