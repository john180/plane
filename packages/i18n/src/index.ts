/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// Components
export { TranslationProvider } from "./provider";

// Hooks
export { useTranslation } from "./hooks/use-translation";
export type { TTranslationStore } from "./hooks/use-translation";

// Types
export type { TLanguage, ILanguageOption } from "./types";
export type { TTranslationKeys } from "./types";
export type { TNamespace } from "./constants/namespaces";

// Utilities
export { resetLanguagePreference, setLanguage } from "./core/set-language";
export { getMatchingSupportedLanguage, getPreferredLanguage, isSupportedLanguage } from "./core/language-detector";
export { getSpaceMeta } from "./core/space-meta";
export type { TSpaceMeta } from "./core/space-meta";
export { i18nInstance, initPromise, loadLanguageNamespace } from "./core";

// Constants
export { FALLBACK_LANGUAGE, SUPPORTED_LANGUAGES, LANGUAGE_STORAGE_KEY } from "./constants/language";

// Localized error utilities
export {
  createLocalizedErrorState,
  LocalizedErrorState,
  resolveDragDropErrorKey,
  resolveDragDropErrorMessage,
} from "./core/localized-errors";

// Default state localization utilities
export {
  DEFAULT_STATE_TRANSLATION_KEYS,
  getLocalizedStateName,
  getStateSearchText,
  matchesStateSearchQuery,
} from "./core/default-states";
export type { TDefaultStateKey, TLocalizableState } from "./core/default-states";

// Timezone bilingual search index
export { getTimezoneSearchAliases } from "./core/timezone-search-index";
