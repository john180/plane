/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TTranslationKeys } from "../types";

const FORM_ERROR_PREFIX = "__plane_i18n_form_error__:";

export type TFormErrorParams = Record<string, string | number>;

export type TFormFieldErrorLike = {
  type?: string;
  message?: unknown;
};

export type TFormErrorTranslator = (key: string, params?: Record<string, unknown>) => string;

function encodeFormErrorToken(key: string, params?: TFormErrorParams): string {
  if (!params || Object.keys(params).length === 0) {
    return `${FORM_ERROR_PREFIX}${key}`;
  }
  return `${FORM_ERROR_PREFIX}${JSON.stringify({ key, params })}`;
}

/**
 * Creates a locale-independent, type-safe error token for React Hook Form
 * (`rules.required`, `rules.maxLength.message`, `rules.minLength.message`,
 * `rules.pattern.message`, `rules.validate`, or `setError`).
 *
 * The token is always a non-empty string, preserving React Hook Form's error
 * `type`, validation timing, and interpolation params across live locale
 * switches without re-validating, remounting, or re-submitting the form.
 */
export function createFormError(key: TTranslationKeys, params?: TFormErrorParams): string {
  return encodeFormErrorToken(key, params);
}

/**
 * Like `createFormError`, for dynamic translation keys returned by shared
 * validators (for example `@plane/utils` `validateWorkspaceName`,
 * `validateSlug`, `validatePersonName`, `validateDisplayName`).
 */
export function createDynamicFormError(key: string, params?: TFormErrorParams): string {
  return encodeFormErrorToken(key, params);
}

/**
 * Resolves a React Hook Form `FieldError` (or raw error message string) into
 * the active locale using `t`.
 *
 * - Tokens created with `createFormError` / `createDynamicFormError` are
 *   translated with the active locale and preserved interpolation params.
 * - Plain strings (such as backend/user-supplied messages) are returned as-is
 *   without any reverse lookup.
 * - Missing or empty errors return `undefined`.
 */
export function resolveFormErrorMessage(
  error: TFormFieldErrorLike | string | undefined | null,
  t: TFormErrorTranslator
): string | undefined {
  const rawMessage = typeof error === "string" ? error : typeof error?.message === "string" ? error.message : undefined;
  if (!rawMessage) return undefined;

  if (!rawMessage.startsWith(FORM_ERROR_PREFIX)) {
    return rawMessage;
  }

  const payload = rawMessage.slice(FORM_ERROR_PREFIX.length);
  if (!payload) return undefined;

  if (payload.startsWith("{")) {
    try {
      const parsed = JSON.parse(payload) as { key?: unknown; params?: unknown };
      if (typeof parsed.key === "string" && parsed.key.length > 0) {
        const params =
          parsed.params && typeof parsed.params === "object" && !Array.isArray(parsed.params)
            ? (parsed.params as Record<string, unknown>)
            : undefined;
        return params ? t(parsed.key, params) : t(parsed.key);
      }
    } catch {
      return undefined;
    }
  }

  return t(payload);
}
