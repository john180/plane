/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { FALLBACK_LANGUAGE, LANGUAGE_BY_TAG } from "../constants/language";
import type { TLanguage } from "../types";
import { i18nInstance } from "./instance";

function coerceToString(key: string, value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (process.env.NODE_ENV !== "production") {
    // eslint-disable-next-line no-console
    console.warn(
      `[i18n] Translation for key "${key}" is not a string (got ${
        value === null ? "null" : typeof value
      }). This is likely a missing key or a namespace-node lookup. Returning the key as fallback.`
    );
  }
  return key;
}

/**
 * Imperative translation helper for non-React call sites (e.g. toast manager,
 * ProseMirror plugins, dynamic getters on shared config objects).
 * Evaluates against the live `i18nInstance` language on every call.
 */
export function translate(key: string, params?: Record<string, unknown>): string {
  return coerceToString(key, params === undefined ? i18nInstance.t(key) : i18nInstance.t(key, params));
}

/**
 * Subscribes to live language changes on `i18nInstance` and returns an unsubscribe function.
 */
export function onLanguageChanged(listener: (language: TLanguage) => void): () => void {
  const handler = (lng: string) => {
    listener(LANGUAGE_BY_TAG.get(lng) ?? FALLBACK_LANGUAGE);
  };
  i18nInstance.on("languageChanged", handler);
  return () => {
    i18nInstance.off("languageChanged", handler);
  };
}
