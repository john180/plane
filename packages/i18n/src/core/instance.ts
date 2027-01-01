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
import type { TNamespace } from "../constants/namespaces";
import type { TLanguage } from "../types";

export const i18nInstance: I18nInstance = createInstance();

// Both tsdown and Vite must resolve these paths before bundling moves this module to dist/.
const localeLoaders = import.meta.glob<{ default: Record<string, unknown> }>([
  "../locales/en/*.json",
  "../locales/zh-CN/*.json",
]);

const loadLocaleResource = async (language: string, namespace: string) => {
  const resolvedLanguage = LANGUAGE_BY_TAG.get(language) ?? FALLBACK_LANGUAGE;
  const load = localeLoaders[`../locales/${resolvedLanguage}/${namespace}.json`];
  if (!load) throw new Error(`Missing i18n resource: ${resolvedLanguage}/${namespace}`);
  return load();
};

i18nInstance.use(ICU).use(initReactI18next).use(resourcesToBackend(loadLocaleResource));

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

const inFlightNamespaceLoads = new Map<string, Promise<void>>();

/**
 * Loads a single `(lng, namespace)` resource bundle into `i18nInstance` without
 * changing the active language or preloading unrelated namespaces.
 */
export async function loadLanguageNamespace(lng: TLanguage, namespace: TNamespace): Promise<void> {
  await initPromise;
  const resolvedLanguage = LANGUAGE_BY_TAG.get(lng) ?? FALLBACK_LANGUAGE;
  if (i18nInstance.hasResourceBundle(resolvedLanguage, namespace)) return;

  const cacheKey = `${resolvedLanguage}:${namespace}`;
  const existingLoad = inFlightNamespaceLoads.get(cacheKey);
  if (existingLoad) return existingLoad;

  const loadPromise = (async () => {
    const { default: bundle } = await loadLocaleResource(resolvedLanguage, namespace);
    i18nInstance.addResourceBundle(resolvedLanguage, namespace, bundle, true, false);
  })().finally(() => {
    inFlightNamespaceLoads.delete(cacheKey);
  });

  inFlightNamespaceLoads.set(cacheKey, loadPromise);
  return loadPromise;
}
