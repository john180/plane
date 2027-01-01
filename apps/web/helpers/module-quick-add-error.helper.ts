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

function extractHttpStatus(rawError: unknown): number | undefined {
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

function collectNormalizedErrorTexts(rawError: unknown, out: string[]): void {
  if (typeof rawError === "string") {
    const trimmed = rawError.trim().toLowerCase();
    if (trimmed) out.push(trimmed);
    return;
  }
  if (Array.isArray(rawError)) {
    for (const item of rawError) {
      collectNormalizedErrorTexts(item, out);
    }
    return;
  }
  if (rawError && typeof rawError === "object") {
    const candidate = rawError as Record<string, unknown>;
    for (const field of ["response", "data", "error", "error_message", "detail", "message", "non_field_errors"]) {
      if (Object.prototype.hasOwnProperty.call(candidate, field)) {
        collectNormalizedErrorTexts(candidate[field], out);
      }
    }
  }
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
  const status = extractHttpStatus(rawError);
  const texts: string[] = [];
  collectNormalizedErrorTexts(rawError, texts);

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
  const status = extractHttpStatus(rawError);
  const texts: string[] = [];
  collectNormalizedErrorTexts(rawError, texts);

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

  if (
    matchesAny(
      texts,
      (text) =>
        text.includes("start date cannot exceed target date") ||
        (text.includes("start_date") && text.includes("target_date"))
    )
  ) {
    return t("stickies_links_errors.module.invalid_date_range");
  }

  if (matchesAny(texts, (text) => text.includes("html content is not valid"))) {
    return t("stickies_links_errors.module.invalid_html");
  }

  return resolveLocalizedErrorMessage(unwrapErrorPayload(rawError), fallback, currentLocale);
}

/**
 * Resolves quick-add work item / calendar existing-issue add errors into localized messages.
 * Maps known work item / calendar error scenarios (permission denied, calendar date range)
 * to existing localized keys and delegates unknown/mixed/empty/object payloads to
 * `resolveLocalizedErrorMessage`.
 */
export function resolveQuickAddIssueErrorMessage(
  rawError: unknown,
  t: TTranslateFn,
  currentLocale: TLanguage | string,
  fallback: string,
  scenario: "calendar" | "work_item" = "work_item"
): string {
  const status = extractHttpStatus(rawError);
  const texts: string[] = [];
  collectNormalizedErrorTexts(rawError, texts);

  if (
    status === 403 ||
    matchesAny(texts, (text) => text.includes("permission") || text.includes("do not have the required"))
  ) {
    return t("work_item_activity.errors.permission_denied");
  }

  if (
    scenario === "calendar" &&
    matchesAny(
      texts,
      (text) => text.includes("start_date") || text.includes("target_date") || text.includes("due date")
    )
  ) {
    return t("issue.layouts.calendar.due_before_start");
  }

  return resolveLocalizedErrorMessage(unwrapErrorPayload(rawError), fallback, currentLocale);
}
