/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useTranslation } from "@plane/i18n";
import { observer } from "mobx-react";
// plane imports
import { SelectField } from "@makeplane/propel/components/select-field";
import { START_OF_THE_WEEK_OPTIONS } from "@plane/constants";
import { setToast } from "@plane/blocks/toast";
import type { EStartOfTheWeek } from "@plane/types";
// components
import { SettingsControlItem } from "@/components/settings/control-item";
// helpers
import { getStartOfWeekLabelKey } from "@/helpers/start-of-week.helper";
// hooks
import { useUserProfile } from "@/hooks/store/user";

export const StartOfWeekPreference = observer(function StartOfWeekPreference(props: {
  option: { title: string; description: string };
}) {
  const { t } = useTranslation();
  // hooks
  const { data: userProfile, updateUserProfile } = useUserProfile();

  const handleStartOfWeekChange = async (val: EStartOfTheWeek) => {
    try {
      await updateUserProfile({ start_of_the_week: val });
      setToast({
        type: "success",
        title: t("common.success"),
        message: t("profile.preferences.start_of_week.success"),
      });
    } catch (_error) {
      setToast({
        type: "error",
        title: t("profile.preferences.start_of_week.error_title"),
        message: t("profile.preferences.start_of_week.error_message"),
      });
    }
  };

  const startOfWeekOptions = START_OF_THE_WEEK_OPTIONS.map((option) => ({
    value: option.value,
    label: t(getStartOfWeekLabelKey(option.value)),
  }));

  return (
    <SettingsControlItem
      title={props.option.title}
      description={props.option.description}
      control={
        <SelectField<EStartOfTheWeek>
          aria-label={props.option.title}
          size="md"
          width="fit"
          options={startOfWeekOptions}
          value={userProfile.start_of_the_week}
          onValueChange={(value) => {
            if (value !== null) void handleStartOfWeekChange(value);
          }}
        />
      }
    />
  );
});
