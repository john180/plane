/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import React, { useEffect } from "react";
import { I18nextProvider } from "react-i18next";
import { FALLBACK_LANGUAGE, LANGUAGE_BY_TAG } from "../constants/language";
import { i18nInstance } from "../core";

interface TranslationProviderProps {
  children: React.ReactNode;
}

export function syncDocumentLanguage(): void {
  if (typeof document === "undefined") return;
  document.documentElement.lang = LANGUAGE_BY_TAG.get(i18nInstance.language) ?? FALLBACK_LANGUAGE;
}

// Render the provider unconditionally: translation readiness is handled before
// hydration (entry.client awaits initPromise). Gating on init with `return null`
// makes the first client render diverge from the server HTML, and React 19
// leaves server DOM it could not adopt in place instead of clearing it.
export const TranslationProvider: React.FC<TranslationProviderProps> = ({ children }) => {
  useEffect(() => {
    syncDocumentLanguage();
    i18nInstance.on("initialized", syncDocumentLanguage);
    i18nInstance.on("languageChanged", syncDocumentLanguage);

    return () => {
      i18nInstance.off("initialized", syncDocumentLanguage);
      i18nInstance.off("languageChanged", syncDocumentLanguage);
    };
  }, []);

  return <I18nextProvider i18n={i18nInstance}>{children}</I18nextProvider>;
};
