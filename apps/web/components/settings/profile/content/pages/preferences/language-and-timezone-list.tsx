/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useRef } from "react";
import { observer } from "mobx-react";
// plane imports
import { SelectField } from "@makeplane/propel/components/select-field";
import { FALLBACK_LANGUAGE, isSupportedLanguage, SUPPORTED_LANGUAGES, useTranslation } from "@plane/i18n";
import { setToast } from "@plane/blocks/toast";
// components
import { TimezoneSelect } from "@/components/global/timezone-select";
import { StartOfWeekPreference } from "@/components/profile/start-of-week-preference";
import { SettingsControlItem } from "@/components/settings/control-item";
// helpers
import { executeLanguageSwitch } from "@/helpers/language-switch.helper";
// hooks
import { useUser, useUserProfile } from "@/hooks/store/user";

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
      await executeLanguageSwitch({
        targetLanguage: value,
        savedProfileLanguage: profile?.language,
        currentLocale,
        latestRequestIdRef: latestLanguageRequestIdRef,
        updateUserProfile,
        fallbackT: t,
        toastKeys: {
          successTitle: "success",
          successMessage: "management.profile.preferences.toasts.language_updated",
          errorTitle: "error",
          errorMessage: "management.profile.preferences.toasts.language_error",
        },
        onToast: setToast,
      });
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
              value={isSupportedLanguage(currentLocale) ? currentLocale : FALLBACK_LANGUAGE}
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
