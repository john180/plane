/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { createInstance } from "i18next";
import { initReactI18next } from "react-i18next";
import ICU from "i18next-icu";
import resourcesToBackend from "i18next-resources-to-backend";
import { FALLBACK_LANGUAGE, LANGUAGE_BY_TAG } from "../constants/language";
import { NAMESPACES, DEFAULT_NAMESPACE } from "../constants/namespaces";
import { getInitialLanguage } from "./language-detector";

import type { i18n as I18nInstance } from "i18next";

export const i18nInstance: I18nInstance = createInstance();

const icuPlugin = new ICU({
  parseErrorHandler: (err, _key, res, options) => {
    if (err instanceof TypeError && options && typeof res === "string") {
      const params = options as Record<string, unknown>;
      return res.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, token: string) => {
        if (Object.prototype.hasOwnProperty.call(params, token) && params[token] !== undefined) {
          return String(params[token]);
        }
        return match;
      });
    }
    return res;
  },
});

i18nInstance
  .use(icuPlugin)
  .use(initReactI18next)
  .use(
    resourcesToBackend((language: string, namespace: string) => {
      const resolvedLanguage = LANGUAGE_BY_TAG.get(language) ?? FALLBACK_LANGUAGE;
      return import(`../locales/${resolvedLanguage}/${namespace}.json`);
    })
  );

const initialLng = getInitialLanguage();

export const initPromise = i18nInstance
  .init({
    lng: initialLng,
    fallbackLng: FALLBACK_LANGUAGE,
    supportedLngs: [...LANGUAGE_BY_TAG.keys()],
    ns: NAMESPACES,
    defaultNS: DEFAULT_NAMESPACE,
    // fallbackNS ensures all namespaces are searched for any key, so components
    // don't need to pass NAMESPACES to useTranslation (which triggers re-render cascades).
    fallbackNS: NAMESPACES.filter((ns) => ns !== DEFAULT_NAMESPACE),
    partialBundledLanguages: true,
    keySeparator: ".",
    nsSeparator: false,
    interpolation: { escapeValue: false },
    returnNull: false,
    returnEmptyString: false,
    // Pinned explicitly even though it's the default — i18next-icu intercepts the
    // format pipeline and returns raw objects regardless of this flag, so the runtime
    // guard in useTranslation is what actually prevents React crashes. Documenting
    // intent here so this isn't accidentally flipped.
    returnObjects: false,
    react: { useSuspense: false },
  })
  // Eagerly pre-load all namespaces for the initial language so they're cached
  // before any component renders. This prevents the re-render cascade that occurs
  // when react-i18next triggers concurrent async loads for unloaded namespaces.
  .then(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = LANGUAGE_BY_TAG.get(i18nInstance.language) ?? FALLBACK_LANGUAGE;
    }

    return i18nInstance.loadNamespaces(NAMESPACES);
  });
