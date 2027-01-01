/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TTranslationStore } from "@plane/i18n";
import { SPECIAL_CHARACTERS, validateSlug } from "@plane/utils";

export type TWorkspaceSlugValidationErrorKey =
  | "validation.slug.required"
  | "validation.slug.max_length"
  | "validation.slug.special_characters"
  | "validation.slug.allowed_characters"
  | "workspace_creation.errors.validation.url_no_spaces";

export type TWorkspaceSlugValidationErrorState = {
  slug: string;
  key: TWorkspaceSlugValidationErrorKey;
} | null;

type TFieldValidationError = {
  type?: string;
  message?: string;
} | null;

const WORKSPACE_NAME_VALIDATION_ERROR_KEYS = new Set<string>([
  "common.errors.required",
  "workspace_creation.errors.validation.name_length",
  "validation.workspace_name.required",
  "validation.workspace_name.max_length",
  "validation.workspace_name.special_characters",
  "validation.workspace_name.allowed_characters",
  "validation.workspace_name.alphanumeric",
]);

export function getWorkspaceSlugValidationErrorKey(slug: string): TWorkspaceSlugValidationErrorKey | null {
  const validation = validateSlug(slug);
  if (validation === true) {
    return null;
  }
  if (validation === "validation.slug.allowed_characters" && /\s/.test(slug)) {
    return "workspace_creation.errors.validation.url_no_spaces";
  }
  return validation as TWorkspaceSlugValidationErrorKey;
}

export function createWorkspaceSlugValidationError(slug: string): TWorkspaceSlugValidationErrorState {
  const key = getWorkspaceSlugValidationErrorKey(slug);
  return key ? { slug, key } : null;
}

export function getActiveWorkspaceSlugValidationErrorKey(
  state: TWorkspaceSlugValidationErrorState,
  currentSlug: string
): TWorkspaceSlugValidationErrorKey | null {
  if (!state || state.slug !== currentSlug) {
    return null;
  }
  return state.key;
}

export function translateWorkspaceSlugError(
  t: TTranslationStore["t"],
  validationErrorKey: string | null | undefined,
  fieldErrorType?: string,
  fallbackFieldMessage?: string
): string | null {
  const resolvedKey =
    validationErrorKey ??
    (fieldErrorType === "required"
      ? "validation.slug.required"
      : fieldErrorType === "maxLength"
        ? "validation.slug.max_length"
        : null);

  if (resolvedKey) {
    if (resolvedKey === "validation.slug.special_characters") {
      return t(resolvedKey, { characters: SPECIAL_CHARACTERS });
    }
    return t(resolvedKey);
  }

  return fallbackFieldMessage ?? null;
}

export function translateWorkspaceNameError(
  t: TTranslationStore["t"],
  fieldError?: TFieldValidationError
): string | undefined {
  if (!fieldError) {
    return undefined;
  }

  const resolvedKey =
    fieldError.message && WORKSPACE_NAME_VALIDATION_ERROR_KEYS.has(fieldError.message)
      ? fieldError.message
      : fieldError.type === "required"
        ? "common.errors.required"
        : fieldError.type === "maxLength"
          ? "workspace_creation.errors.validation.name_length"
          : null;

  if (resolvedKey) {
    if (resolvedKey === "validation.workspace_name.special_characters") {
      return t(resolvedKey, { characters: SPECIAL_CHARACTERS });
    }
    return t(resolvedKey);
  }

  return fieldError.message;
}

export function translateWorkspaceOrganizationSizeError(
  t: TTranslationStore["t"],
  fieldError?: TFieldValidationError
): string | undefined {
  if (!fieldError) {
    return undefined;
  }

  if (fieldError.type === "required" || fieldError.message === "common.errors.required") {
    return t("common.errors.required");
  }

  return fieldError.message;
}
