/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { renderFormattedDate } from "@plane/utils";

export const TIMEZONE_PARTS_FORMAT_OPTIONS: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
};

type TNumericTimeZoneParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

/**
 * Safely creates an Intl.DateTimeFormat for extracting numeric wall-clock parts in a timezone.
 * Returns null if the timezone is empty or invalid instead of throwing RangeError.
 */
export const createTimeZonePartsFormatter = (timeZone: string | null | undefined): Intl.DateTimeFormat | null => {
  if (!timeZone) return null;
  try {
    return new Intl.DateTimeFormat("en-US", {
      ...TIMEZONE_PARTS_FORMAT_OPTIONS,
      timeZone,
    });
  } catch {
    return null;
  }
};

const getTimeZoneParts = (date: Date, formatter: Intl.DateTimeFormat): TNumericTimeZoneParts | undefined => {
  if (Number.isNaN(date.getTime())) return;

  const parts = formatter.formatToParts(date);
  const getPart = (type: Intl.DateTimeFormatPartTypes) => {
    const value = parts.find((part) => part.type === type)?.value;
    return value !== undefined ? Number(value) : Number.NaN;
  };

  const year = getPart("year");
  const month = getPart("month");
  const day = getPart("day");
  const hour = getPart("hour") % 24;
  const minute = getPart("minute");
  const second = getPart("second");

  if ([year, month, day, hour, minute, second].some(Number.isNaN)) return;

  return { year, month, day, hour, minute, second };
};

const getDateFromTimeZoneParts = (date: Date, formatter: Intl.DateTimeFormat): Date | undefined => {
  const parts = getTimeZoneParts(date, formatter);
  if (!parts) return;

  const zonedDate = new Date(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  zonedDate.setFullYear(parts.year);
  return zonedDate;
};

/**
 * Formats an ISO/timestamp date string in a target timezone using numeric Intl parts
 * instead of parsing localized date strings with `new Date(...)`.
 */
export const formatDateWithTimeZoneParts = (
  date: string,
  formatter: Intl.DateTimeFormat | null,
  formatToken: string = "MMM dd, yyyy",
  locale?: string
): string | undefined => {
  if (!date || !formatter) return;
  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return;
  const convertedDate = getDateFromTimeZoneParts(parsedDate, formatter);
  if (!convertedDate) return;
  return renderFormattedDate(convertedDate, formatToken, locale);
};

/**
 * Formats a start/end date range in a target timezone. Returns undefined if either date or
 * the timezone formatter is missing/invalid so callers can hide the tooltip instead of
 * interpolating "undefined → undefined".
 */
export const formatDateRangeWithTimeZoneParts = (
  startDate: string | null | undefined,
  endDate: string | null | undefined,
  formatter: Intl.DateTimeFormat | null,
  formatToken: string = "MMM dd, yyyy",
  locale?: string
): string | undefined => {
  if (!startDate || !endDate || !formatter) return;
  const formattedStart = formatDateWithTimeZoneParts(startDate, formatter, formatToken, locale);
  const formattedEnd = formatDateWithTimeZoneParts(endDate, formatter, formatToken, locale);
  if (!formattedStart || !formattedEnd) return;
  return `${formattedStart} → ${formattedEnd}`;
};

/**
 * Computes a timezone's UTC offset as `UTC ±HH:mm` using numeric Intl parts (preserving DST
 * semantics and returning undefined for zero UTC offset or invalid/missing timezones).
 */
export const getTimeZoneUTCOffset = (
  formatter: Intl.DateTimeFormat | null,
  referenceDate: Date = new Date()
): string | undefined => {
  if (!formatter || Number.isNaN(referenceDate.getTime())) return;

  const parts = getTimeZoneParts(referenceDate, formatter);
  if (!parts) return;

  const zonedAsUtcMs = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  const referenceUtcMs = Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate(),
    referenceDate.getUTCHours(),
    referenceDate.getUTCMinutes(),
    referenceDate.getUTCSeconds()
  );

  const offsetInMinutes = Math.round((zonedAsUtcMs - referenceUtcMs) / 60000);
  if (!offsetInMinutes) return;

  const absMinutes = Math.abs(offsetInMinutes);
  const hours = Math.floor(absMinutes / 60);
  const minutes = absMinutes % 60;
  const sign = offsetInMinutes > 0 ? "+" : "-";
  return `UTC ${sign}${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
};
