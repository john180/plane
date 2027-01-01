/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useMemo } from "react";
import type { ReactNode } from "react";
import useSWR from "swr";
import { useTranslation } from "@plane/i18n";
// helpers
import type { TLocalizedTimezoneOption } from "@/helpers/timezone-i18n.helper";
import { buildTimezoneOptions } from "@/helpers/timezone-i18n.helper";
// services
import timezoneService from "@/services/timezone.service";

export type TUseTimezoneOption = TLocalizedTimezoneOption & {
  content: ReactNode;
};

const renderTimezoneContent = (timezone: TLocalizedTimezoneOption) => {
  if (!timezone.utcOffset) return timezone.label;
  return (
    <div className="flex gap-1.5">
      <span className="text-placeholder">{timezone.utcOffset}</span>
      <span className="text-secondary">{timezone.label}</span>
    </div>
  );
};

const useTimezone = () => {
  const { t, currentLocale } = useTranslation();

  // fetching the timezone from the server
  const {
    data: timezones,
    isLoading: timezoneIsLoading,
    error: timezonesError,
  } = useSWR("TIMEZONES_LIST", () => timezoneService.fetch(), {
    refreshInterval: 0,
  });

  // derived values
  const isDisabled = timezoneIsLoading || timezonesError || !timezones;

  const options: TUseTimezoneOption[] = useMemo(() => {
    void currentLocale;
    return buildTimezoneOptions(timezones?.timezones, t).map((option) =>
      Object.assign(option, { content: renderTimezoneContent(option) })
    );
  }, [timezones?.timezones, t, currentLocale]);

  const selectedTimezone = (value: string | undefined) => options.find((option) => option.value === value)?.content;

  return {
    timezones: options,
    isLoading: timezoneIsLoading,
    error: timezonesError,
    disabled: isDisabled,
    selectedValue: selectedTimezone,
  };
};

export default useTimezone;
