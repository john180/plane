/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

export type TSnoozePeriod = "AM" | "PM";

export type TSnoozeTimeParts = {
  hours: number;
  minutes: number;
};

const toValidDate = (date: Date | string | undefined | null): Date | undefined => {
  if (!date) return undefined;

  if (date instanceof Date) {
    return Number.isNaN(date.getTime()) ? undefined : date;
  }

  const [yearString, monthString, dayString] = date.substring(0, 10).split("-");
  const year = Number.parseInt(yearString, 10);
  const month = Number.parseInt(monthString, 10);
  const day = Number.parseInt(dayString, 10);
  if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day)) return undefined;

  const parsed = new Date(year, month - 1, day);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
};

/**
 * Converts a 12-hour clock hour (1-12) and AM/PM period into a 24-hour clock hour (0-23).
 * 12 AM -> 00, 1..11 AM -> 01..11, 12 PM -> 12, 1..11 PM -> 13..23.
 */
export const convert12HourTo24Hour = (hour12: number, period: TSnoozePeriod): number => {
  if (period === "AM") return hour12 === 12 ? 0 : hour12;
  return hour12 === 12 ? 12 : hour12 + 12;
};

/**
 * Parses a "HH:mm" 12-hour time string with AM/PM period into 24-hour `{ hours, minutes }`.
 */
export const parseSnoozeTimeTo24Hour = (time: string, period: TSnoozePeriod): TSnoozeTimeParts | null => {
  const parts = time.split(":");
  if (parts.length !== 2) return null;

  const [hourStr, minuteStr] = parts;
  if (!/^\d{1,2}$/.test(hourStr) || !/^\d{2}$/.test(minuteStr)) return null;

  const hour12 = Number.parseInt(hourStr, 10);
  const minutes = Number.parseInt(minuteStr, 10);

  if (hour12 < 1 || hour12 > 12 || minutes < 0 || minutes > 59) return null;

  return {
    hours: convert12HourTo24Hour(hour12, period),
    minutes,
  };
};

/**
 * Filters selectable 12-hour time options for a given snooze date and AM/PM period,
 * excluding past times when the selected date is today.
 */
export const filterAvailableSnoozeTimeOptions = <T extends { value: string }>(
  options: readonly T[],
  selectedDate: Date | string | undefined,
  period: TSnoozePeriod,
  now: Date = new Date()
): T[] => {
  if (!selectedDate) return [...options];

  const parsedSelectedDate = toValidDate(selectedDate);
  if (!parsedSelectedDate || now.toDateString() !== parsedSelectedDate.toDateString()) {
    return [...options];
  }

  const currentHours = now.getHours();
  const currentMinutes = now.getMinutes();

  return options.filter((optionTime) => {
    const parsedTime = parseSnoozeTimeTo24Hour(optionTime.value, period);
    if (!parsedTime) return false;

    if (parsedTime.hours < currentHours) return false;
    if (parsedTime.hours === currentHours && parsedTime.minutes < currentMinutes) return false;

    return true;
  });
};

/**
 * Builds the final snooze Date payload from selected date, 12-hour "HH:mm" time, and AM/PM period.
 */
export const buildSnoozeDateTime = (
  date: Date | string | undefined,
  time: string | undefined,
  period: TSnoozePeriod
): Date | undefined => {
  if (!date || !time) return undefined;

  const parsedTime = parseSnoozeTimeTo24Hour(time, period);
  if (!parsedTime) return undefined;

  const dateTime = toValidDate(date);
  if (!dateTime) return undefined;

  const result = new Date(dateTime.getTime());
  result.setHours(parsedTime.hours);
  result.setMinutes(parsedTime.minutes);
  return result;
};
