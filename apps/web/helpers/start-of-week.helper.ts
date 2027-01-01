/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { EStartOfTheWeek } from "@plane/types";

export const START_OF_WEEK_LABEL_KEYS = {
  [EStartOfTheWeek.SUNDAY]: "management.profile.preferences.start_of_week.days.sunday",
  [EStartOfTheWeek.MONDAY]: "management.profile.preferences.start_of_week.days.monday",
  [EStartOfTheWeek.TUESDAY]: "management.profile.preferences.start_of_week.days.tuesday",
  [EStartOfTheWeek.WEDNESDAY]: "management.profile.preferences.start_of_week.days.wednesday",
  [EStartOfTheWeek.THURSDAY]: "management.profile.preferences.start_of_week.days.thursday",
  [EStartOfTheWeek.FRIDAY]: "management.profile.preferences.start_of_week.days.friday",
  [EStartOfTheWeek.SATURDAY]: "management.profile.preferences.start_of_week.days.saturday",
} as const;

export type TStartOfWeekLabelKey = (typeof START_OF_WEEK_LABEL_KEYS)[EStartOfTheWeek];

export function getStartOfWeekLabelKey(day: EStartOfTheWeek): TStartOfWeekLabelKey {
  return START_OF_WEEK_LABEL_KEYS[day];
}
