/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useCallback, useMemo } from "react";
import { useTranslation } from "@plane/i18n";
import { useProject } from "@/hooks/store/use-project";
import { useUser } from "@/hooks/store/user";
import {
  createTimeZonePartsFormatter,
  formatDateRangeWithTimeZoneParts,
  formatDateWithTimeZoneParts,
  getTimeZoneUTCOffset,
} from "./use-timezone-converter.utils";

export {
  createTimeZonePartsFormatter,
  formatDateRangeWithTimeZoneParts,
  formatDateWithTimeZoneParts,
  getTimeZoneUTCOffset,
} from "./use-timezone-converter.utils";

export const useTimeZoneConverter = (projectId: string) => {
  const { currentLocale } = useTranslation();
  const { data: user } = useUser();
  const { getProjectById } = useProject();
  const userTimezone = user?.user_timezone;
  const projectTimezone = getProjectById(projectId)?.timezone;

  const userTimeZonePartsFormatter = useMemo(() => createTimeZonePartsFormatter(userTimezone), [userTimezone]);
  const projectTimeZonePartsFormatter = useMemo(() => createTimeZonePartsFormatter(projectTimezone), [projectTimezone]);

  /**
   * Render a date in the user's timezone
   * @param date - The date to render
   * @param formatToken - The format token to use
   * @returns The formatted date
   */
  const renderFormattedDateInUserTimezone = useCallback(
    (date: string, formatToken: string = "MMM dd, yyyy") =>
      formatDateWithTimeZoneParts(date, userTimeZonePartsFormatter, formatToken, currentLocale),
    [userTimeZonePartsFormatter, currentLocale]
  );

  /**
   * Render a start/end date range in the user's timezone
   * Returns undefined if either date or the user's timezone is missing/invalid
   */
  const renderFormattedDateRangeInUserTimezone = useCallback(
    (startDate: string | null | undefined, endDate: string | null | undefined, formatToken: string = "MMM dd, yyyy") =>
      formatDateRangeWithTimeZoneParts(startDate, endDate, userTimeZonePartsFormatter, formatToken, currentLocale),
    [userTimeZonePartsFormatter, currentLocale]
  );

  /**
   * Get the project's UTC offset
   * @returns The project's UTC offset
   */
  const getProjectUTCOffset = useCallback(
    () => getTimeZoneUTCOffset(projectTimeZonePartsFormatter),
    [projectTimeZonePartsFormatter]
  );

  /**
   * Check if the project's timezone is different from the user's timezone
   * @returns True if the project's timezone is different from the user's timezone, false otherwise
   */
  const isProjectTimeZoneDifferent = useCallback(() => {
    if (!projectTimezone || !userTimezone) return false;
    return projectTimezone !== userTimezone;
  }, [projectTimezone, userTimezone]);

  return {
    renderFormattedDateInUserTimezone,
    renderFormattedDateRangeInUserTimezone,
    getProjectUTCOffset,
    isProjectTimeZoneDifferent,
  };
};
