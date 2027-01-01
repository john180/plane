/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TLanguage } from "@plane/i18n";

const SENSITIVE_OR_INTERNAL_ERROR_REGEX =
  /(bearer\s+\S+|plane_api_[a-z0-9_-]+|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+|\b(api[_ -]?key|secret[_ -]?key|access[_ -]?token|refresh[_ -]?token|csrf[_ -]?token|authorization|password)\b\s*[:=]|traceback\s*\(most recent call last\)|\n\s*at\s+\S+|<!doctype\s+html|<html[\s>])/i;

export type TResolveLocalizedErrorOptions = {
  /**
   * Optional map of known business error codes to already-localized messages.
   * When matched against the error payload's error code(s), the mapped message
   * is returned across all locales instead of falling back or echoing raw text.
   */
  knownErrorMessages?: Record<string, string>;
};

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

function collectErrorCodes(rawError: unknown, codes: Set<string>): void {
  if (typeof rawError === "string") {
    const trimmed = rawError.trim();
    if (trimmed.length > 0) codes.add(trimmed);
    return;
  }
  if (typeof rawError === "number") {
    codes.add(String(rawError));
    return;
  }
  if (Array.isArray(rawError)) {
    for (const item of rawError) {
      collectErrorCodes(item, codes);
    }
    return;
  }
  if (rawError && typeof rawError === "object") {
    const candidate = rawError as Record<string, unknown>;
    for (const field of ["error_code", "code", "reason", "error"]) {
      if (Object.prototype.hasOwnProperty.call(candidate, field)) {
        collectErrorCodes(candidate[field], codes);
      }
    }
  }
}

function matchKnownErrorMessage(rawError: unknown, knownErrorMessages?: Record<string, string>): string | undefined {
  if (!knownErrorMessages || typeof knownErrorMessages !== "object") return undefined;
  const codes = new Set<string>();
  collectErrorCodes(rawError, codes);
  for (const code of codes) {
    if (!Object.prototype.hasOwnProperty.call(knownErrorMessages, code)) continue;
    const matched = knownErrorMessages[code];
    if (typeof matched === "string" && matched.trim().length > 0) {
      return matched;
    }
  }
  return undefined;
}

/**
 * Safely resolves a server or runtime error message for UI display.
 * - First checks `options.knownErrorMessages` for explicit business error codes.
 * - Never echoes sensitive payloads (tokens, credentials, stack traces, HTML).
 * - In Simplified Chinese (`zh-CN`), always falls back to the localized `fallback`
 *   when no explicit business error code matches (preventing mixed EN/ZH backend
 *   errors such as `Project "测试项目" already exists` from leaking English).
 * - In English (`en`), preserves safe non-empty raw error strings and falls back when absent.
 */
export function resolveLocalizedErrorMessage(
  rawError: unknown,
  fallback: string,
  currentLocale: TLanguage | string,
  options?: TResolveLocalizedErrorOptions
): string {
  const knownMessage = matchKnownErrorMessage(rawError, options?.knownErrorMessages);
  if (knownMessage) return knownMessage;

  const rawText = extractRawErrorText(rawError);
  if (!rawText) return fallback;

  if (SENSITIVE_OR_INTERNAL_ERROR_REGEX.test(rawText)) {
    return fallback;
  }

  if (currentLocale === "zh-CN") {
    return fallback;
  }

  return rawText;
}
