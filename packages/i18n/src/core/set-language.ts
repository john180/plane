/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { initPromise, i18nInstance } from "./instance";
import { FALLBACK_LANGUAGE, LANGUAGE_STORAGE_KEY } from "../constants/language";
import { getBrowserPreferredLanguage, isSupportedLanguage } from "./language-detector";
import type { TLanguage } from "../types";

export async function setLanguage(lng: TLanguage): Promise<void> {
  const isValidLanguage = isSupportedLanguage(lng);
  const targetLanguage: TLanguage = isValidLanguage ? lng : FALLBACK_LANGUAGE;

  await initPromise;
  await i18nInstance.changeLanguage(targetLanguage);

  if (typeof window !== "undefined") {
    try {
      if (isValidLanguage) {
        window.localStorage.setItem(LANGUAGE_STORAGE_KEY, targetLanguage);
      } else if (!isSupportedLanguage(window.localStorage.getItem(LANGUAGE_STORAGE_KEY))) {
        window.localStorage.removeItem(LANGUAGE_STORAGE_KEY);
      }
    } catch {
      // Ignore storage access errors (e.g. restricted or private browsing mode)
    }
  }

  if (typeof document !== "undefined") {
    document.documentElement.lang = targetLanguage;
  }
}

export async function resetLanguagePreference(): Promise<void> {
  const lng = getBrowserPreferredLanguage();

  await initPromise;
  await i18nInstance.changeLanguage(lng);

  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    } catch {
      // Ignore storage access errors (e.g. restricted or private browsing mode)
    }
  }

  if (typeof document !== "undefined") {
    document.documentElement.lang = lng;
  }
}
