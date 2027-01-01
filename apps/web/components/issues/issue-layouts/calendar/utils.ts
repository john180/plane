/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TCalendarLayouts, TIssue } from "@plane/types";

type TTranslateFn = (key: string, params?: Record<string, any>) => string;

export const getLocalizedCalendarMonth = (
  t: TTranslateFn,
  monthNumber: number,
  variant: "long" | "short" = "long"
): string => {
  const normalizedMonth = Math.min(12, Math.max(1, Math.trunc(monthNumber)));
  return t(`work_item_activity.calendar.months.${variant}.${normalizedMonth}`);
};

export const getLocalizedCalendarWeekday = (t: TTranslateFn, dayOfWeek: number): string => {
  const normalizedDay = ((Math.trunc(dayOfWeek) % 7) + 7) % 7;
  return t(`work_item_activity.calendar.days.short.${normalizedDay}`);
};

export const getLocalizedCalendarLayoutTitle = (t: TTranslateFn, layout: TCalendarLayouts): string =>
  t(`work_item_activity.calendar.layouts.${layout}`);

export const formatCalendarMonthYear = (t: TTranslateFn, date: Date): string =>
  t("work_item_activity.calendar.formats.month_year", {
    month: getLocalizedCalendarMonth(t, date.getMonth() + 1, "long"),
    year: date.getFullYear(),
  });

export const formatCalendarFullDate = (t: TTranslateFn, date: Date): string =>
  t("work_item_activity.calendar.formats.full_date", {
    day: date.getDate(),
    month: getLocalizedCalendarMonth(t, date.getMonth() + 1, "long"),
    year: date.getFullYear(),
  });

export const formatCalendarWeekRangeHeader = (t: TTranslateFn, firstDay: Date, lastDay: Date): string => {
  if (firstDay.getMonth() === lastDay.getMonth() && firstDay.getFullYear() === lastDay.getFullYear()) {
    return formatCalendarMonthYear(t, firstDay);
  }

  if (firstDay.getFullYear() !== lastDay.getFullYear()) {
    return t("work_item_activity.calendar.formats.week_range_cross_year", {
      startMonth: getLocalizedCalendarMonth(t, firstDay.getMonth() + 1, "short"),
      startYear: firstDay.getFullYear(),
      endMonth: getLocalizedCalendarMonth(t, lastDay.getMonth() + 1, "short"),
      endYear: lastDay.getFullYear(),
    });
  }

  return t("work_item_activity.calendar.formats.week_range_same_year", {
    startMonth: getLocalizedCalendarMonth(t, firstDay.getMonth() + 1, "short"),
    endMonth: getLocalizedCalendarMonth(t, lastDay.getMonth() + 1, "short"),
    year: lastDay.getFullYear(),
  });
};

export const handleDragDrop = async (
  issueId: string,
  sourceDate: string,
  destinationDate: string,
  workspaceSlug: string | undefined,
  projectId: string | undefined,
  updateIssue?: (projectId: string, issueId: string, data: Partial<TIssue>) => Promise<void>
) => {
  if (!workspaceSlug || !projectId || !updateIssue) return;

  if (sourceDate === destinationDate) return;

  const updatedIssue = {
    id: issueId,
    target_date: destinationDate,
  };

  return await updateIssue(projectId, updatedIssue.id, updatedIssue);
};
