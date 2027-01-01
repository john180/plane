/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { FALLBACK_LANGUAGE, i18nInstance, isSupportedLanguage } from "@plane/i18n";
import type { TLanguage } from "@plane/i18n";
import type { TUserProfile } from "@plane/types";

export type TLanguageSwitchToast = {
  type: "success" | "error";
  title: string;
  message: string;
};

export type TLanguageSwitchToastKeys = {
  successTitle: string;
  successMessage: string;
  errorTitle: string;
  errorMessage: string;
};

export type TExecuteLanguageSwitchParams = {
  targetLanguage: string;
  savedProfileLanguage?: string;
  currentLocale: TLanguage;
  latestRequestIdRef: { current: number };
  updateUserProfile: (data: Partial<TUserProfile>) => Promise<TUserProfile | undefined>;
  fallbackT: (key: string) => string;
  toastKeys: TLanguageSwitchToastKeys;
  onToast: (toast: TLanguageSwitchToast) => void;
};

export function getEffectiveLanguage(fallbackLocale?: string): TLanguage {
  if (i18nInstance.isInitialized && isSupportedLanguage(i18nInstance.language)) {
    return i18nInstance.language;
  }
  if (isSupportedLanguage(fallbackLocale)) {
    return fallbackLocale;
  }
  return FALLBACK_LANGUAGE;
}

export function translateEffectiveLanguage(key: string, fallbackT: (k: string) => string): string {
  if (i18nInstance.isInitialized && isSupportedLanguage(i18nInstance.language)) {
    const translated: unknown = i18nInstance.t(key, { lng: i18nInstance.language });
    if (typeof translated === "string") return translated;
  }
  return fallbackT(key);
}

export async function executeLanguageSwitch({
  targetLanguage,
  savedProfileLanguage,
  currentLocale,
  latestRequestIdRef,
  updateUserProfile,
  fallbackT,
  toastKeys,
  onToast,
}: TExecuteLanguageSwitchParams): Promise<boolean> {
  if (!isSupportedLanguage(targetLanguage)) return false;

  const effectiveLanguage = getEffectiveLanguage(currentLocale);
  // Only skip when the target language is both already saved and currently active in UI.
  // If the profile saved the language but applying it previously failed, allow retrying.
  if (savedProfileLanguage === targetLanguage && effectiveLanguage === targetLanguage) {
    return false;
  }

  const requestId = ++latestRequestIdRef.current;

  try {
    const updatedProfile = await updateUserProfile({ language: targetLanguage });
    if (requestId !== latestRequestIdRef.current) return false;

    const isApplied = !i18nInstance.isInitialized || i18nInstance.language === targetLanguage;
    if (!updatedProfile || !isApplied) {
      onToast({
        type: "error",
        title: translateEffectiveLanguage(toastKeys.errorTitle, fallbackT),
        message: translateEffectiveLanguage(toastKeys.errorMessage, fallbackT),
      });
      return false;
    }

    onToast({
      type: "success",
      title: translateEffectiveLanguage(toastKeys.successTitle, fallbackT),
      message: translateEffectiveLanguage(toastKeys.successMessage, fallbackT),
    });
    return true;
  } catch {
    if (requestId !== latestRequestIdRef.current) return false;
    onToast({
      type: "error",
      title: translateEffectiveLanguage(toastKeys.errorTitle, fallbackT),
      message: translateEffectiveLanguage(toastKeys.errorMessage, fallbackT),
    });
    return false;
  }
}
