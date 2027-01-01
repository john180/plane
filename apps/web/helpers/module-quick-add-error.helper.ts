/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TLanguage } from "@plane/i18n";
import { resolveLocalizedErrorMessage } from "./localized-error.helper";

export type TTranslateFn = (key: string, params?: Record<string, unknown>) => string;

export type TLinkUrlFieldError = {
  type?: string;
  message?: string;
};

/**
 * Resolves the placeholder text for the Sticky editor.
 * Returns an empty string when user content exists, and the localized placeholder when empty.
 */
export function getStickyEditorPlaceholder(isContentEmpty: boolean, t: TTranslateFn): string {
  if (!isContentEmpty) return "";
  return t("stickies_links_errors.sticky.placeholder");
}

/**
 * Resolves the validation error message for link modal URL inputs.
 * Distinguishes missing/required errors from invalid URL format errors,
 * and re-evaluates dynamically through `t()` so live language switches update the message.
 */
export function getLinkUrlFieldError(urlError: TLinkUrlFieldError | undefined, t: TTranslateFn): string | undefined {
  if (!urlError) return undefined;
  if (urlError.type === "required") {
    return t("link.modal.url.required");
  }
  return t("common.url_is_invalid");
}

const START_DATE_TOKEN = "start[\\s_-]?date";
const END_OR_TARGET_DATE_TOKEN = "(?:target|due|end)[\\s_-]?date";

const START_AFTER_TARGET_DATE_REGEX = new RegExp(
  `\\b${START_DATE_TOKEN}\\b\\s+(?:(?:cannot|can't|must\\s+not|should\\s+not)\\s+(?:exceed|be\\s+(?:after|later\\s+than|greater\\s+than))|(?:exceeds|is\\s+(?:after|later\\s+than|greater\\s+than))|must\\s+be\\s+(?:on\\s+or\\s+)?(?:before|earlier\\s+than|less\\s+than(?:\\s+or\\s+equal\\s+to)?))\\s+(?:the\\s+)?\\b${END_OR_TARGET_DATE_TOKEN}\\b`,
  "i"
);

const TARGET_BEFORE_START_DATE_REGEX = new RegExp(
  `\\b${END_OR_TARGET_DATE_TOKEN}\\b\\s+(?:(?:cannot|can't|must\\s+not|should\\s+not)\\s+(?:precede|be\\s+(?:before|earlier\\s+than|less\\s+than))|(?:precedes|is\\s+(?:before|earlier\\s+than|less\\s+than))|must\\s+be\\s+(?:on\\s+or\\s+)?(?:after|later\\s+than|greater\\s+than(?:\\s+or\\s+equal\\s+to)?))\\s+(?:the\\s+)?\\b${START_DATE_TOKEN}\\b`,
  "i"
);

export function extractErrorHttpStatus(rawError: unknown): number | undefined {
  if (!rawError || typeof rawError !== "object") return undefined;
  const candidate = rawError as {
    status?: unknown;
    statusCode?: unknown;
    response?: { status?: unknown };
  };
  if (typeof candidate.status === "number") return candidate.status;
  if (typeof candidate.statusCode === "number") return candidate.statusCode;
  if (typeof candidate.response?.status === "number") return candidate.response.status;
  return undefined;
}

function unwrapErrorPayload(rawError: unknown): unknown {
  if (!rawError || typeof rawError !== "object") return rawError;
  const candidate = rawError as Record<string, unknown>;
  if (candidate.response && typeof candidate.response === "object") {
    const response = candidate.response as Record<string, unknown>;
    if (response.data !== undefined) return unwrapErrorPayload(response.data);
  }
  if (candidate.data !== undefined && candidate.data !== null) {
    return unwrapErrorPayload(candidate.data);
  }
  if (candidate.non_field_errors !== undefined) {
    return candidate.non_field_errors;
  }
  return rawError;
}

export function collectNormalizedErrorTexts(rawError: unknown, out: string[] = []): string[] {
  if (typeof rawError === "string") {
    const trimmed = rawError.trim().toLowerCase();
    if (trimmed) out.push(trimmed);
    return out;
  }
  if (Array.isArray(rawError)) {
    for (const item of rawError) {
      collectNormalizedErrorTexts(item, out);
    }
    return out;
  }
  if (rawError && typeof rawError === "object") {
    const candidate = rawError as Record<string, unknown>;
    for (const field of ["response", "data", "error", "error_message", "detail", "message", "non_field_errors"]) {
      if (Object.prototype.hasOwnProperty.call(candidate, field)) {
        collectNormalizedErrorTexts(candidate[field], out);
      }
    }
  }
  return out;
}

export function isDateOrderValidationErrorText(text: string): boolean {
  return START_AFTER_TARGET_DATE_REGEX.test(text) || TARGET_BEFORE_START_DATE_REGEX.test(text);
}

export function isDateOrderValidationError(texts: string[]): boolean {
  return texts.some(isDateOrderValidationErrorText);
}

function matchesAny(texts: string[], predicate: (text: string) => boolean): boolean {
  return texts.some(predicate);
}

/**
 * Resolves module link create/update API errors into localized messages.
 * Maps known backend validation & permission errors and delegates unknown/mixed/empty payloads
 * to `resolveLocalizedErrorMessage`.
 */
export function resolveModuleLinkErrorMessage(
  rawError: unknown,
  t: TTranslateFn,
  currentLocale: TLanguage | string,
  fallback: string
): string {
  const status = extractErrorHttpStatus(rawError);
  const texts = collectNormalizedErrorTexts(rawError);

  if (
    status === 403 ||
    matchesAny(texts, (text) => text.includes("permission") || text.includes("do not have the required"))
  ) {
    return t("work_item_activity.errors.permission_denied");
  }

  if (matchesAny(texts, (text) => text.includes("invalid url"))) {
    return t("work_item_activity.errors.invalid_url");
  }

  if (matchesAny(texts, (text) => text.includes("url already exists"))) {
    return t("stickies_links_errors.link.duplicate_url");
  }

  return resolveLocalizedErrorMessage(unwrapErrorPayload(rawError), fallback, currentLocale);
}

/**
 * Resolves module create/update API errors into localized messages.
 * Maps known backend module errors and delegates unknown/mixed/empty/object payloads
 * to `resolveLocalizedErrorMessage`.
 */
export function resolveModuleErrorMessage(
  rawError: unknown,
  t: TTranslateFn,
  currentLocale: TLanguage | string,
  fallback: string
): string {
  const status = extractErrorHttpStatus(rawError);
  const texts = collectNormalizedErrorTexts(rawError);

  if (
    status === 403 ||
    matchesAny(texts, (text) => text.includes("permission") || text.includes("do not have the required"))
  ) {
    return t("work_item_activity.errors.permission_denied");
  }

  if (
    matchesAny(
      texts,
      (text) => text.includes("module with this name already exists") || text.includes("module_name_already_exist")
    )
  ) {
    return t("stickies_links_errors.module.name_already_exists");
  }

  if (matchesAny(texts, (text) => text.includes("archived module cannot be updated"))) {
    return t("stickies_links_errors.module.archived_cannot_update");
  }

  if (status === 404 || matchesAny(texts, (text) => text.includes("module not found"))) {
    return t("stickies_links_errors.module.not_found");
  }

  if (isDateOrderValidationError(texts)) {
    return t("stickies_links_errors.module.invalid_date_range");
  }

  if (matchesAny(texts, (text) => text.includes("html content is not valid"))) {
    return t("stickies_links_errors.module.invalid_html");
  }

  return resolveLocalizedErrorMessage(unwrapErrorPayload(rawError), fallback, currentLocale);
}

/**
 * Resolves quick-add work item / calendar existing-issue add errors into localized messages.
 * Maps known work item / calendar error scenarios (permission denied, date order validation)
 * to existing localized keys and delegates unknown/mixed/empty/object payloads to
 * `resolveLocalizedErrorMessage`.
 */
export function resolveQuickAddIssueErrorMessage(
  rawError: unknown,
  t: TTranslateFn,
  currentLocale: TLanguage | string,
  fallback: string,
  _scenario: "calendar" | "work_item" = "work_item"
): string {
  const status = extractErrorHttpStatus(rawError);
  const texts = collectNormalizedErrorTexts(rawError);

  if (
    status === 403 ||
    matchesAny(texts, (text) => text.includes("permission") || text.includes("do not have the required"))
  ) {
    return t("work_item_activity.errors.permission_denied");
  }

  if (isDateOrderValidationError(texts)) {
    return t("issue.layouts.calendar.due_before_start");
  }

  return resolveLocalizedErrorMessage(unwrapErrorPayload(rawError), fallback, currentLocale);
}
