/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useRef } from "react";
import { observer } from "mobx-react";
// plane imports
import { SelectField } from "@makeplane/propel/components/select-field";
import { i18nInstance, isSupportedLanguage, SUPPORTED_LANGUAGES, useTranslation } from "@plane/i18n";
import type { TLanguage } from "@plane/i18n";
import { setToast } from "@plane/blocks/toast";
// components
import { TimezoneSelect } from "@/components/global/timezone-select";
import { StartOfWeekPreference } from "@/components/profile/start-of-week-preference";
import { SettingsControlItem } from "@/components/settings/control-item";
// hooks
import { useUser, useUserProfile } from "@/hooks/store/user";

function translateForLanguage(lng: TLanguage, key: string, fallbackT: (k: string) => string): string {
  if (i18nInstance.isInitialized) {
    const translated: unknown = i18nInstance.t(key, { lng });
    if (typeof translated === "string") return translated;
  }
  return fallbackT(key);
}

export const ProfileSettingsLanguageAndTimezonePreferencesList = observer(
  function ProfileSettingsLanguageAndTimezonePreferencesList() {
    // refs
    const latestLanguageRequestIdRef = useRef(0);
    // store hooks
    const {
      data: user,
      updateCurrentUser,
      userProfile: { data: profile },
    } = useUser();
    const { updateUserProfile } = useUserProfile();
    // translation
    const { currentLocale, t } = useTranslation();

    const handleTimezoneChange = async (value: string) => {
      try {
        await updateCurrentUser({ user_timezone: value });
        setToast({
          title: t("success"),
          message: t("management.profile.preferences.toasts.timezone_updated"),
          type: "success",
        });
      } catch (_error) {
        setToast({
          title: t("error"),
          message: t("management.profile.preferences.toasts.timezone_error"),
          type: "error",
        });
      }
    };

    const handleLanguageChange = async (value: string) => {
      if (!isSupportedLanguage(value)) return;
      if (profile?.language === value && currentLocale === value) return;

      const requestId = ++latestLanguageRequestIdRef.current;
      try {
        const updatedProfile = await updateUserProfile({ language: value });
        if (requestId !== latestLanguageRequestIdRef.current) return;

        if (!updatedProfile) {
          setToast({
            title: t("error"),
            message: t("management.profile.preferences.toasts.language_error"),
            type: "error",
          });
          return;
        }

        setToast({
          title: translateForLanguage(value, "success", t),
          message: translateForLanguage(value, "management.profile.preferences.toasts.language_updated", t),
          type: "success",
        });
      } catch (_error) {
        if (requestId !== latestLanguageRequestIdRef.current) return;
        setToast({
          title: t("error"),
          message: t("management.profile.preferences.toasts.language_error"),
          type: "error",
        });
      }
    };

    return (
      <div className="flex flex-col gap-y-1">
        <SettingsControlItem
          title={t("timezone")}
          description={t("timezone_setting")}
          control={
            <TimezoneSelect
              value={user?.user_timezone || "Asia/Kolkata"}
              onChange={handleTimezoneChange}
              label={t("timezone")}
              size="md"
              width="fit"
              className="max-w-72 [&_button]:max-w-full"
            />
          }
        />
        <SettingsControlItem
          title={t("language")}
          description={t("language_setting")}
          control={
            <SelectField<string>
              aria-label={t("language")}
              size="md"
              width="fit"
              options={SUPPORTED_LANGUAGES}
              value={isSupportedLanguage(profile?.language) ? profile.language : currentLocale}
              onValueChange={(value) => {
                if (value !== null) void handleLanguageChange(value);
              }}
              placeholder={t("common.select_language")}
            />
          }
        />
        <StartOfWeekPreference
          option={{
            title: t("management.profile.preferences.start_of_week.title"),
            description: t("management.profile.preferences.start_of_week.description"),
          }}
        />
      </div>
    );
  }
);
