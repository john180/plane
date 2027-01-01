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
  | "validation.slug.allowed_characters";

export type TWorkspaceSlugValidationErrorState = {
  slug: string;
  key: TWorkspaceSlugValidationErrorKey;
} | null;

export function getWorkspaceSlugValidationErrorKey(slug: string): TWorkspaceSlugValidationErrorKey | null {
  const validation = validateSlug(slug);
  return validation === true ? null : (validation as TWorkspaceSlugValidationErrorKey);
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
