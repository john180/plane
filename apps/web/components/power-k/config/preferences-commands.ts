/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useCallback, useRef } from "react";
import { useTheme } from "next-themes";
import { CalendarOutline, GlobeOutline, PaletteOutline, TranslateOutline } from "@makeplane/propel/icons";
// plane imports
import { i18nInstance, isSupportedLanguage, useTranslation } from "@plane/i18n";
import type { TLanguage } from "@plane/i18n";
import { setToast } from "@plane/blocks/toast";
import type { EStartOfTheWeek, TUserProfile } from "@plane/types";
// components
import type { TPowerKCommandConfig } from "@/components/power-k/core/types";
// hooks
import { useUser, useUserProfile } from "@/hooks/store/user";

function translateForLanguage(lng: TLanguage, key: string, fallbackT: (k: string) => string): string {
  if (i18nInstance.isInitialized) {
    const translated: unknown = i18nInstance.t(key, { lng });
    if (typeof translated === "string") return translated;
  }
  return fallbackT(key);
}

/**
 * Preferences commands - Preferences related commands
 */
export const usePowerKPreferencesCommands = (): TPowerKCommandConfig[] => {
  // refs
  const latestLanguageRequestIdRef = useRef(0);
  // store hooks
  const { setTheme } = useTheme();
  const { updateCurrentUser } = useUser();
  const { data: profile, updateUserProfile, updateUserTheme } = useUserProfile();
  // translation
  const { currentLocale, t } = useTranslation();

  const handleUpdateTheme = useCallback(
    async (newTheme: string) => {
      setTheme(newTheme);
      return updateUserTheme({ theme: newTheme })
        .then(() => {
          setToast({
            type: "success",
            title: t("web_shell.power_k.theme_updated_title"),
            message: t("web_shell.power_k.theme_reloading_message"),
          });
          // reload the page after showing the toast
          window.location.reload();
          return;
        })
        .catch(() => {
          setToast({
            type: "error",
            title: t("toast.error"),
            message: t("power_k.preferences_actions.toast.theme.error"),
          });
          return;
        });
    },
    [setTheme, t, updateUserTheme]
  );

  const handleUpdateTimezone = useCallback(
    (value: string) => {
      updateCurrentUser({ user_timezone: value })
        .then(() => {
          setToast({
            type: "success",
            title: t("toast.success"),
            message: t("power_k.preferences_actions.toast.timezone.success"),
          });
          return;
        })
        .catch(() => {
          setToast({
            type: "error",
            title: t("toast.error"),
            message: t("power_k.preferences_actions.toast.timezone.error"),
          });
          return;
        });
    },
    [t, updateCurrentUser]
  );

  const handleUpdateUserProfile = useCallback(
    async (payload: Partial<TUserProfile>) => {
      const targetLanguage =
        "language" in payload && isSupportedLanguage(payload.language) ? payload.language : undefined;
      if (targetLanguage && profile?.language === targetLanguage && currentLocale === targetLanguage) return;

      const requestId = targetLanguage ? ++latestLanguageRequestIdRef.current : undefined;
      try {
        const updatedProfile = await updateUserProfile(payload);
        if (requestId !== undefined && requestId !== latestLanguageRequestIdRef.current) return;

        if (!updatedProfile) {
          setToast({
            type: "error",
            title: t("toast.error"),
            message: t("power_k.preferences_actions.toast.generic.error"),
          });
          return;
        }

        setToast({
          type: "success",
          title: targetLanguage ? translateForLanguage(targetLanguage, "toast.success", t) : t("toast.success"),
          message: targetLanguage
            ? translateForLanguage(targetLanguage, "power_k.preferences_actions.toast.generic.success", t)
            : t("power_k.preferences_actions.toast.generic.success"),
        });
      } catch (_error) {
        if (requestId !== undefined && requestId !== latestLanguageRequestIdRef.current) return;
        setToast({
          type: "error",
          title: t("toast.error"),
          message: t("power_k.preferences_actions.toast.generic.error"),
        });
      }
    },
    [currentLocale, profile?.language, t, updateUserProfile]
  );

  return [
    {
      id: "update_interface_theme",
      group: "preferences",
      type: "change-page",
      page: "update-theme",
      i18n_title: "power_k.preferences_actions.update_theme",
      icon: PaletteOutline,
      onSelect: (data) => {
        const theme = data as string;
        void handleUpdateTheme(theme);
      },
      isEnabled: () => true,
      isVisible: () => true,
      closeOnSelect: true,
    },
    {
      id: "update_timezone",
      group: "preferences",
      page: "update-timezone",
      type: "change-page",
      i18n_title: "power_k.preferences_actions.update_timezone",
      icon: GlobeOutline,
      onSelect: (data) => {
        const timezone = data as string;
        handleUpdateTimezone(timezone);
      },
      isEnabled: () => true,
      isVisible: () => true,
      closeOnSelect: true,
    },
    {
      id: "update_start_of_week",
      group: "preferences",
      page: "update-start-of-week",
      type: "change-page",
      i18n_title: "power_k.preferences_actions.update_start_of_week",
      icon: CalendarOutline,
      onSelect: (data) => {
        const startOfWeek = data as EStartOfTheWeek;
        void handleUpdateUserProfile({ start_of_the_week: startOfWeek });
      },
      isEnabled: () => true,
      isVisible: () => true,
      closeOnSelect: true,
    },
    {
      id: "update_interface_language",
      group: "preferences",
      page: "update-language",
      type: "change-page",
      i18n_title: "power_k.preferences_actions.update_language",
      icon: TranslateOutline,
      onSelect: (data) => {
        const language = typeof data === "string" ? data : undefined;
        if (language && isSupportedLanguage(language)) {
          void handleUpdateUserProfile({ language });
        }
      },
      isEnabled: () => true,
      isVisible: () => true,
      closeOnSelect: true,
    },
  ];
};
