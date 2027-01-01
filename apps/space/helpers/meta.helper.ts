/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { FALLBACK_LANGUAGE, getMatchingSupportedLanguage, getPreferredLanguage } from "@plane/i18n";
import type { TLanguage } from "@plane/i18n";

export const parseAcceptLanguageHeader = (header: string | null | undefined): string[] => {
  if (!header) return [];

  return (
    header
      .split(",")
      .map((part) => {
        const [tag, ...params] = part.trim().split(";");
        const qParam = params.find((param) => param.trim().startsWith("q="));
        const q = qParam ? Number.parseFloat(qParam.trim().slice(2)) : 1;
        return {
          tag: tag?.trim() ?? "",
          q: Number.isFinite(q) ? q : 0,
        };
      })
      .filter((entry) => entry.tag.length > 0 && entry.q > 0)
      // oxlint-disable-next-line unicorn/no-array-sort
      .sort((a, b) => b.q - a.q)
      .map((entry) => entry.tag)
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
