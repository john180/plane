/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TLanguage } from "@plane/i18n";

const CJK_CHAR_REGEX = /[\u3400-\u9fff\uf900-\ufaff]/;

function extractRawErrorText(rawError: unknown): string | undefined {
  if (typeof rawError === "string") {
    const trimmed = rawError.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (Array.isArray(rawError)) {
    for (const item of rawError) {
      const extracted = extractRawErrorText(item);
      if (extracted) return extracted;
    }
    return undefined;
  }
  if (rawError && typeof rawError === "object") {
    const candidate = rawError as Record<string, unknown>;
    return (
      extractRawErrorText(candidate.error) ??
      extractRawErrorText(candidate.error_message) ??
      extractRawErrorText(candidate.message) ??
      extractRawErrorText(candidate.detail)
    );
  }
  return undefined;
}

/**
 * Safely resolves a server or runtime error message for UI display.
 * - In English (`en`), preserves non-empty raw error strings and falls back when absent.
 * - In Simplified Chinese (`zh-CN`), preserves messages that already contain CJK text
 *   and safely falls back to the localized `fallback` for unlocalized English server errors.
 */
export function resolveLocalizedErrorMessage(
  rawError: unknown,
  fallback: string,
  currentLocale: TLanguage | string
): string {
  const rawText = extractRawErrorText(rawError);
  if (!rawText) return fallback;
  if (currentLocale === "zh-CN") {
    return CJK_CHAR_REGEX.test(rawText) ? rawText : fallback;
  }
  return rawText;
}
