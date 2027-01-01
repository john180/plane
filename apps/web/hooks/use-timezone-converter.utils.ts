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

const getDateFromTimeZoneParts = (date: Date, formatter: Intl.DateTimeFormat): Date | undefined => {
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

  const zonedDate = new Date(year, month - 1, day, hour, minute, second);
  zonedDate.setFullYear(year);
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
