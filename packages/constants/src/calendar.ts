/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TCalendarLayouts } from "@plane/types";
import { EStartOfTheWeek } from "@plane/types";

export const MONTHS_LIST: {
  [monthNumber: number]: {
    i18n_short_title: string;
    i18n_title: string;
  };
} = {
  1: {
    i18n_short_title: "work_item_activity.calendar.months.short.1",
    i18n_title: "work_item_activity.calendar.months.long.1",
  },
  2: {
    i18n_short_title: "work_item_activity.calendar.months.short.2",
    i18n_title: "work_item_activity.calendar.months.long.2",
  },
  3: {
    i18n_short_title: "work_item_activity.calendar.months.short.3",
    i18n_title: "work_item_activity.calendar.months.long.3",
  },
  4: {
    i18n_short_title: "work_item_activity.calendar.months.short.4",
    i18n_title: "work_item_activity.calendar.months.long.4",
  },
  5: {
    i18n_short_title: "work_item_activity.calendar.months.short.5",
    i18n_title: "work_item_activity.calendar.months.long.5",
  },
  6: {
    i18n_short_title: "work_item_activity.calendar.months.short.6",
    i18n_title: "work_item_activity.calendar.months.long.6",
  },
  7: {
    i18n_short_title: "work_item_activity.calendar.months.short.7",
    i18n_title: "work_item_activity.calendar.months.long.7",
  },
  8: {
    i18n_short_title: "work_item_activity.calendar.months.short.8",
    i18n_title: "work_item_activity.calendar.months.long.8",
  },
  9: {
    i18n_short_title: "work_item_activity.calendar.months.short.9",
    i18n_title: "work_item_activity.calendar.months.long.9",
  },
  10: {
    i18n_short_title: "work_item_activity.calendar.months.short.10",
    i18n_title: "work_item_activity.calendar.months.long.10",
  },
  11: {
    i18n_short_title: "work_item_activity.calendar.months.short.11",
    i18n_title: "work_item_activity.calendar.months.long.11",
  },
  12: {
    i18n_short_title: "work_item_activity.calendar.months.short.12",
    i18n_title: "work_item_activity.calendar.months.long.12",
  },
};

export const DAYS_LIST: {
  [dayIndex: number]: {
    i18n_short_title: string;
    i18n_title: string;
    value: EStartOfTheWeek;
  };
} = {
  1: {
    i18n_short_title: "work_item_activity.calendar.days.short.0",
    i18n_title: "management.profile.preferences.start_of_week.days.sunday",
    value: EStartOfTheWeek.SUNDAY,
  },
  2: {
    i18n_short_title: "work_item_activity.calendar.days.short.1",
    i18n_title: "management.profile.preferences.start_of_week.days.monday",
    value: EStartOfTheWeek.MONDAY,
  },
  3: {
    i18n_short_title: "work_item_activity.calendar.days.short.2",
    i18n_title: "management.profile.preferences.start_of_week.days.tuesday",
    value: EStartOfTheWeek.TUESDAY,
  },
  4: {
    i18n_short_title: "work_item_activity.calendar.days.short.3",
    i18n_title: "management.profile.preferences.start_of_week.days.wednesday",
    value: EStartOfTheWeek.WEDNESDAY,
  },
  5: {
    i18n_short_title: "work_item_activity.calendar.days.short.4",
    i18n_title: "management.profile.preferences.start_of_week.days.thursday",
    value: EStartOfTheWeek.THURSDAY,
  },
  6: {
    i18n_short_title: "work_item_activity.calendar.days.short.5",
    i18n_title: "management.profile.preferences.start_of_week.days.friday",
    value: EStartOfTheWeek.FRIDAY,
  },
  7: {
    i18n_short_title: "work_item_activity.calendar.days.short.6",
    i18n_title: "management.profile.preferences.start_of_week.days.saturday",
    value: EStartOfTheWeek.SATURDAY,
  },
};

export const CALENDAR_LAYOUTS: {
  [layout in TCalendarLayouts]: {
    key: TCalendarLayouts;
    i18n_title: string;
  };
} = {
  month: {
    key: "month",
    i18n_title: "work_item_activity.calendar.layouts.month",
  },
  week: {
    key: "week",
    i18n_title: "work_item_activity.calendar.layouts.week",
  },
};
