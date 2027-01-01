/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { format } from "date-fns";
import { enUS, zhCN } from "date-fns/locale";
import type { CalendarLabels, CalendarProps } from "@makeplane/propel/components/calendar";
import type { TLanguage, TTranslationStore } from "@plane/i18n";

/** The default trigger label format — a short, unambiguous day. Overridden by `formatToken`. */
export const DEFAULT_DATE_FORMAT_TOKEN = "MMM dd, yyyy";

/** Natural Simplified Chinese date format used when the caller leaves `formatToken` at the default. */
export const ZH_CN_DEFAULT_DATE_FORMAT_TOKEN = "yyyy年M月d日";

/** Resolves the per-call `date-fns` locale without mutating any global locale state. */
export function getDateFnsLocale(locale: TLanguage) {
  return locale === "zh-CN" ? zhCN : enUS;
}

/**
 * Formats a date using the active UI locale. Explicit numeric formats (e.g. `dd/MM/yyyy`) and
 * English default formatting remain unchanged; the default `MMM dd, yyyy` token renders in natural
 * Chinese order (`2027年1月2日`) under `zh-CN`.
 */
export function formatDateForLocale(date: Date, formatToken: string, locale: TLanguage): string {
  const dateFnsLocale = getDateFnsLocale(locale);
  if (locale === "zh-CN" && formatToken === DEFAULT_DATE_FORMAT_TOKEN) {
    return format(date, ZH_CN_DEFAULT_DATE_FORMAT_TOKEN, { locale: dateFnsLocale });
  }
  return format(date, formatToken, { locale: dateFnsLocale });
}

function translateCalendarLabel(t: TTranslationStore["t"], key: string, params?: Record<string, string>): string {
  let result = params ? t(key, params) : t(key);
  if (params) {
    for (const [paramKey, paramValue] of Object.entries(params)) {
      result = result.replaceAll(`{${paramKey}}`, paramValue);
    }
  }
  return result;
}

/**
 * Builds per-render `locale` and accessible `labels` props for `@makeplane/propel`'s `Calendar`
 * without mutating any global library locale.
 */
export function getCalendarLocaleProps(
  currentLocale: TLanguage,
  t: TTranslationStore["t"]
): Pick<CalendarProps, "locale" | "labels"> {
  const dateFnsLocale = getDateFnsLocale(currentLocale);

  const labels: CalendarLabels = {
    labelPrevious: () => translateCalendarLabel(t, "calendar.previous_month"),
    labelNext: () => translateCalendarLabel(t, "calendar.next_month"),
    labelPreviousYear: () => translateCalendarLabel(t, "calendar.previous_year"),
    labelNextYear: () => translateCalendarLabel(t, "calendar.next_year"),
    labelPreviousYearPage: () => translateCalendarLabel(t, "calendar.previous_year_page"),
    labelNextYearPage: () => translateCalendarLabel(t, "calendar.next_year_page"),
    labelMonthDropdown: () => translateCalendarLabel(t, "calendar.choose_month"),
    labelYearDropdown: () => translateCalendarLabel(t, "calendar.choose_year"),
    labelMonthView: (year: string) => translateCalendarLabel(t, "calendar.choose_month_for_year", { year }),
    labelYearView: (firstYear: string, lastYear: string) =>
      translateCalendarLabel(t, "calendar.choose_year_range", { firstYear, lastYear }),
    labelDayButton: (date, modifiers, _options, dateLib) => {
      let label = dateLib ? dateLib.format(date, "PPPP") : format(date, "PPPP", { locale: dateFnsLocale });
      if (modifiers.today) {
        const translated = translateCalendarLabel(t, "calendar.today_label", { date: label });
        if (translated !== "calendar.today_label") label = translated;
      }
      if (modifiers.selected) {
        const translated = translateCalendarLabel(t, "calendar.selected_label", { date: label });
        if (translated !== "calendar.selected_label") label = translated;
      }
      return label;
    },
    labelGridcell: (date, modifiers, _options, dateLib) => {
      let label = dateLib ? dateLib.format(date, "PPPP") : format(date, "PPPP", { locale: dateFnsLocale });
      if (modifiers?.today) {
        const translated = translateCalendarLabel(t, "calendar.today_label", { date: label });
        if (translated !== "calendar.today_label") label = translated;
      }
      return label;
    },
  };

  return {
    locale: dateFnsLocale,
    labels,
  };
}

/**
 * Turns a `minDate` / `maxDate` pair into propel `Calendar` day matchers. Both bounds are
 * inclusive, so they become "before min" / "after max" exclusions rather than the bounds
 * themselves. Typed structurally — react-day-picker's `Matcher` reaches this package only through
 * propel, so it is not imported here.
 */
export function buildDisabledMatchers(
  minDate?: Date,
  maxDate?: Date
): ({ before: Date } | { after: Date })[] | undefined {
  if (!minDate && !maxDate) return undefined;
  const matchers: ({ before: Date } | { after: Date })[] = [];
  if (minDate) matchers.push({ before: minDate });
  if (maxDate) matchers.push({ after: maxDate });
  return matchers;
}
