/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { initPromise, i18nInstance } from "./instance";
import { FALLBACK_LANGUAGE, LANGUAGE_STORAGE_KEY } from "../constants/language";
import { getBrowserPreferredLanguage, isSupportedLanguage } from "./language-detector";
import type { TLanguage } from "../types";

function readStoredLanguage(): string | null {
  if (typeof window === "undefined") return null;

  try {
    return window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
  } catch {
    return null;
  }
}

function clearStoredLanguage(): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  } catch {
    // Ignore storage access errors (e.g. restricted or private browsing mode)
  }
}

export async function setLanguage(lng: TLanguage): Promise<void> {
  await initPromise;

  const isValidLanguage = isSupportedLanguage(lng);
  let targetLanguage: TLanguage;

  if (isValidLanguage) {
    targetLanguage = lng;
  } else {
    const storedLanguage = readStoredLanguage();
    if (isSupportedLanguage(storedLanguage)) {
      targetLanguage = storedLanguage;
    } else {
      if (storedLanguage !== null) {
        clearStoredLanguage();
      }
      targetLanguage = isSupportedLanguage(i18nInstance.language) ? i18nInstance.language : FALLBACK_LANGUAGE;
    }
  }

  const previousDocumentLang = typeof document !== "undefined" ? document.documentElement.lang : undefined;
  if (typeof document !== "undefined") {
    document.documentElement.lang = targetLanguage;
  }

  try {
    await i18nInstance.changeLanguage(targetLanguage);
  } catch (error) {
    if (typeof document !== "undefined" && previousDocumentLang !== undefined) {
      document.documentElement.lang = previousDocumentLang;
    }
    throw error;
  }

  if (isValidLanguage && typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, targetLanguage);
    } catch {
      // Ignore storage access errors (e.g. restricted or private browsing mode)
    }
  }
}

export async function resetLanguagePreference(): Promise<void> {
  const lng = getBrowserPreferredLanguage();

  await initPromise;

  const previousDocumentLang = typeof document !== "undefined" ? document.documentElement.lang : undefined;
  if (typeof document !== "undefined") {
    document.documentElement.lang = lng;
  }

  try {
    await i18nInstance.changeLanguage(lng);
  } catch (error) {
    if (typeof document !== "undefined" && previousDocumentLang !== undefined) {
      document.documentElement.lang = previousDocumentLang;
    }
    throw error;
  }

  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    } catch {
      // Ignore storage access errors (e.g. restricted or private browsing mode)
    }
  }
}
