/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { FALLBACK_LANGUAGE, LANGUAGE_STORAGE_KEY, SUPPORTED_LANGUAGES } from "../constants/language";
import type { TLanguage } from "../types";

type TLanguageDetectionOptions = {
  storedLanguage?: unknown;
  browserLanguages?: readonly unknown[];
};

const SUPPORTED_LANGUAGE_SET = new Set<string>(SUPPORTED_LANGUAGES.map((language) => language.value));
const SIMPLIFIED_CHINESE_REGIONS = new Set(["CN", "SG"]);

export function isSupportedLanguage(language: unknown): language is TLanguage {
  return typeof language === "string" && SUPPORTED_LANGUAGE_SET.has(language);
}

function parseLanguageTag(language: string): Intl.Locale | undefined {
  const normalizedTag = language.trim().replaceAll("_", "-");
  if (!normalizedTag) return undefined;

  try {
    return new Intl.Locale(normalizedTag);
  } catch {
    return undefined;
  }
}

export function getMatchingSupportedLanguage(language: unknown): TLanguage | undefined {
  if (typeof language !== "string") return undefined;

  const locale = parseLanguageTag(language);
  if (!locale) return undefined;

  if (locale.language === "en") return "en";

  if (locale.language === "zh") {
    if (locale.script && locale.script !== "Hans") return undefined;
    if (locale.region && !SIMPLIFIED_CHINESE_REGIONS.has(locale.region)) return undefined;
    return "zh-CN";
  }

  return undefined;
}

export function getPreferredLanguage({
  storedLanguage,
  browserLanguages = [],
}: TLanguageDetectionOptions = {}): TLanguage {
  if (isSupportedLanguage(storedLanguage)) return storedLanguage;

  for (const language of browserLanguages) {
    const supportedLanguage = getMatchingSupportedLanguage(language);
    if (supportedLanguage) return supportedLanguage;
  }

  return FALLBACK_LANGUAGE;
}

export function getBrowserLanguages(): string[] {
  if (typeof navigator === "undefined") return [];

  const languages = Array.isArray(navigator.languages) ? [...navigator.languages] : [];
  if (navigator.language) languages.push(navigator.language);

  return [...new Set(languages)];
}

function getStoredLanguage(): string | null {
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

export function getInitialLanguage(): TLanguage {
  if (typeof window === "undefined") return FALLBACK_LANGUAGE;

  const storedLanguage = getStoredLanguage();
  if (storedLanguage !== null && !isSupportedLanguage(storedLanguage)) {
    clearStoredLanguage();
  }

  return getPreferredLanguage({
    storedLanguage,
    browserLanguages: getBrowserLanguages(),
  });
}

export function getBrowserPreferredLanguage(): TLanguage {
  return getPreferredLanguage({ browserLanguages: getBrowserLanguages() });
}
