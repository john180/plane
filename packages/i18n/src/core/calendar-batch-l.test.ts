/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createInstance } from "i18next";
import { afterEach, describe, expect, it } from "vitest";
import { i18nInstance, initPromise } from "./instance";
import { setLanguage } from "./set-language";

const require = createRequire(import.meta.url);
const ICU = require("i18next-icu") as { default?: new () => unknown } | (new () => unknown);
const IcuConstructor = (typeof ICU === "function" ? ICU : ICU.default) as new () => Parameters<
  ReturnType<typeof createInstance>["use"]
>[0];

const currentDir = dirname(fileURLToPath(import.meta.url));
const localesRoot = resolve(currentDir, "../locales");

const enCalendar = JSON.parse(readFileSync(resolve(localesRoot, "en/calendar.json"), "utf8")) as Record<
  string,
  unknown
>;
const zhCalendar = JSON.parse(readFileSync(resolve(localesRoot, "zh-CN/calendar.json"), "utf8")) as Record<
  string,
  unknown
>;
const enAutomation = JSON.parse(readFileSync(resolve(localesRoot, "en/automation.json"), "utf8")) as Record<
  string,
  unknown
>;
const zhAutomation = JSON.parse(readFileSync(resolve(localesRoot, "zh-CN/automation.json"), "utf8")) as Record<
  string,
  unknown
>;

const repoRoot = resolve(currentDir, "../../../..");

type TSnoozePeriod = "AM" | "PM";
type TSnoozeModalUtilsModule = {
  buildSnoozeDateTime: (date: Date | undefined, time: string | undefined, period: TSnoozePeriod) => Date | undefined;
  filterAvailableSnoozeTimeOptions: <T extends { value: string }>(
    options: readonly T[],
    selectedDate: Date | undefined,
    period: TSnoozePeriod,
    now?: Date
  ) => T[];
};
type TNotificationConstantsModule = {
  allTimeIn30MinutesInterval12HoursFormat: Array<{ label: string; value: string }>;
};

async function loadSnoozeModalUtils(): Promise<TSnoozeModalUtilsModule> {
  const utilsPath = resolve(
    repoRoot,
    "apps/web/components/workspace-notifications/sidebar/notification-card/options/snooze/modal.utils.ts"
  );
  return (await import(pathToFileURL(utilsPath).href)) as TSnoozeModalUtilsModule;
}

async function loadNotificationTimeOptions(): Promise<Array<{ label: string; value: string }>> {
  const constantsPath = resolve(repoRoot, "packages/constants/src/notification.ts");
  const mod = (await import(pathToFileURL(constantsPath).href)) as TNotificationConstantsModule;
  return mod.allTimeIn30MinutesInterval12HoursFormat;
}

async function createCalendarI18n(lng: "en" | "zh-CN") {
  const instance = createInstance();
  await instance.use(new IcuConstructor()).init({
    lng,
    fallbackLng: "en",
    ns: ["calendar", "automation"],
    defaultNS: "calendar",
    keySeparator: ".",
    nsSeparator: false,
    interpolation: { escapeValue: false },
    resources: {
      en: { calendar: enCalendar, automation: enAutomation },
      "zh-CN": { calendar: zhCalendar, automation: zhAutomation },
    },
  });
  return instance;
}

const originalDocument = globalThis.document;

afterEach(async () => {
  await setLanguage("en");
  if (originalDocument === undefined) {
    delete (globalThis as unknown as { document?: unknown }).document;
  } else {
    (globalThis as unknown as { document: Document }).document = originalDocument;
  }
});

describe("Batch L calendar i18n & setLanguage document.lang synchronization", () => {
  it("resolves all calendar accessibility and navigation labels in en and zh-CN with matching ICU variables", async () => {
    const i18n = await createCalendarI18n("en");
    expect(i18n.t("calendar.previous_month")).toBe("Go to the Previous Month");
    expect(i18n.t("calendar.next_month")).toBe("Go to the Next Month");
    expect(i18n.t("calendar.choose_month_for_year", { year: "2027" })).toBe("Choose month for 2027");
    expect(i18n.t("calendar.choose_year_range", { firstYear: "2020", lastYear: "2031" })).toBe(
      "Choose year from 2020 to 2031"
    );
    expect(i18n.t("calendar.today_label", { date: "Friday, January 1st, 2027" })).toBe(
      "Today, Friday, January 1st, 2027"
    );
    expect(i18n.t("calendar.selected_label", { date: "Friday, January 1st, 2027" })).toBe(
      "Friday, January 1st, 2027, selected"
    );

    await i18n.changeLanguage("zh-CN");
    expect(i18n.t("calendar.previous_month")).toBe("前往上个月");
    expect(i18n.t("calendar.next_month")).toBe("前往下个月");
    expect(i18n.t("calendar.previous_year")).toBe("上一年");
    expect(i18n.t("calendar.next_year")).toBe("下一年");
    expect(i18n.t("calendar.previous_year_page")).toBe("前 12 年");
    expect(i18n.t("calendar.next_year_page")).toBe("后 12 年");
    expect(i18n.t("calendar.choose_month")).toBe("选择月份");
    expect(i18n.t("calendar.choose_year")).toBe("选择年份");
    expect(i18n.t("calendar.choose_month_for_year", { year: "2027" })).toBe("选择 2027 年的月份");
    expect(i18n.t("calendar.choose_year_range", { firstYear: "2020", lastYear: "2031" })).toBe("选择 2020 至 2031 年");
    expect(i18n.t("calendar.today_label", { date: "2027年1月1日 星期五" })).toBe("今天，2027年1月1日 星期五");
    expect(i18n.t("calendar.selected_label", { date: "2027年1月1日 星期五" })).toBe("2027年1月1日 星期五，已选择");
  });

  it("updates document.documentElement.lang before languageChanged listeners run during setLanguage", async () => {
    await initPromise;
    const mockDocument = { documentElement: { lang: "en" } };
    (globalThis as unknown as { document: typeof mockDocument }).document = mockDocument;

    const observedLangs: string[] = [];
    const onLanguageChanged = () => {
      observedLangs.push(document.documentElement.lang);
    };
    i18nInstance.on("languageChanged", onLanguageChanged);
    try {
      await setLanguage("zh-CN");
      await setLanguage("en");
    } finally {
      i18nInstance.off("languageChanged", onLanguageChanged);
    }

    expect(observedLangs).toEqual(["zh-CN", "en"]);
  });

  it("localizes notification snooze AM/PM display to 上午/下午 in zh-CN while keeping AM/PM in en and internal values", async () => {
    const i18n = await createCalendarI18n("en");
    expect(i18n.t("automations.trigger.schedule.am", { ns: "automation" })).toBe("AM");
    expect(i18n.t("automations.trigger.schedule.pm", { ns: "automation" })).toBe("PM");

    await i18n.changeLanguage("zh-CN");
    expect(i18n.t("automations.trigger.schedule.am", { ns: "automation" })).toBe("上午");
    expect(i18n.t("automations.trigger.schedule.pm", { ns: "automation" })).toBe("下午");

    await i18n.changeLanguage("en");
    expect(i18n.t("automations.trigger.schedule.am", { ns: "automation" })).toBe("AM");
    expect(i18n.t("automations.trigger.schedule.pm", { ns: "automation" })).toBe("PM");

    // Verify notification snooze modal preserves internal "AM" / "PM" values while displaying localized labels
    // for both Tabs and the trigger's current period, and delegates both filtering and submit to shared utils.
    const snoozeModalSource = readFileSync(
      resolve(
        repoRoot,
        "apps/web/components/workspace-notifications/sidebar/notification-card/options/snooze/modal.tsx"
      ),
      "utf8"
    );
    expect(snoozeModalSource).toContain('<Tab value="AM" label={t("automations.trigger.schedule.am")} />');
    expect(snoozeModalSource).toContain('<Tab value="PM" label={t("automations.trigger.schedule.pm")} />');
    expect(snoozeModalSource).toContain('watch("period") === "AM"');
    expect(snoozeModalSource).toContain('? t("automations.trigger.schedule.am")');
    expect(snoozeModalSource).toContain(': t("automations.trigger.schedule.pm")');
    expect(snoozeModalSource).toContain("filterAvailableSnoozeTimeOptions(");
    expect(snoozeModalSource).toContain("buildSnoozeDateTime(");

    // Execute actual production conversion & filtering logic for boundary and regular times
    const { buildSnoozeDateTime, filterAvailableSnoozeTimeOptions } = await loadSnoozeModalUtils();
    const allTimeIn30MinutesInterval12HoursFormat = await loadNotificationTimeOptions();
    const baseDate = new Date(2027, 0, 2, 0, 0, 0, 0);
    expect(buildSnoozeDateTime(baseDate, "12:00", "AM")?.getHours()).toBe(0);
    expect(buildSnoozeDateTime(baseDate, "12:30", "AM")?.getHours()).toBe(0);
    expect(buildSnoozeDateTime(baseDate, "12:30", "AM")?.getMinutes()).toBe(30);
    expect(buildSnoozeDateTime(baseDate, "12:00", "PM")?.getHours()).toBe(12);
    expect(buildSnoozeDateTime(baseDate, "12:30", "PM")?.getHours()).toBe(12);
    expect(buildSnoozeDateTime(baseDate, "12:30", "PM")?.getMinutes()).toBe(30);
    expect(buildSnoozeDateTime(baseDate, "09:30", "AM")?.getHours()).toBe(9);
    expect(buildSnoozeDateTime(baseDate, "03:30", "PM")?.getHours()).toBe(15);

    const morningNow = new Date(2027, 0, 2, 9, 15, 0, 0);
    const filteredAm = filterAvailableSnoozeTimeOptions(
      allTimeIn30MinutesInterval12HoursFormat,
      morningNow,
      "AM",
      morningNow
    ).map((opt) => opt.value);
    expect(filteredAm).not.toContain("12:00");
    expect(filteredAm).not.toContain("12:30");
    expect(filteredAm[0]).toBe("09:30");

    const noonNow = new Date(2027, 0, 2, 12, 15, 0, 0);
    expect(filterAvailableSnoozeTimeOptions(allTimeIn30MinutesInterval12HoursFormat, noonNow, "AM", noonNow)).toEqual(
      []
    );
    const filteredPm = filterAvailableSnoozeTimeOptions(
      allTimeIn30MinutesInterval12HoursFormat,
      noonNow,
      "PM",
      noonNow
    ).map((opt) => opt.value);
    expect(filteredPm).not.toContain("12:00");
    expect(filteredPm[0]).toBe("12:30");
  }, 15_000);

  it("wires getCalendarLocaleProps to all five propel Calendar entries across blocks and web", () => {
    const calendarEntries: { path: string; expectedCalendars: number }[] = [
      { path: "packages/blocks/src/property-select/date-select.tsx", expectedCalendars: 1 },
      { path: "packages/blocks/src/property-select/date-range-select.tsx", expectedCalendars: 1 },
      { path: "apps/web/components/core/filters/date-filter-modal.tsx", expectedCalendars: 2 },
      { path: "apps/web/components/inbox/modals/snooze-issue-modal.tsx", expectedCalendars: 1 },
    ];

    let totalCalendars = 0;
    for (const entry of calendarEntries) {
      const source = readFileSync(resolve(repoRoot, entry.path), "utf8");
      const calendarMatches = source.match(/<Calendar\b/g) ?? [];
      const spreadMatches = source.match(/\{\.\.\.calendarLocaleProps\}/g) ?? [];
      expect(calendarMatches.length).toBe(entry.expectedCalendars);
      expect(spreadMatches.length).toBe(entry.expectedCalendars);
      expect(source).toContain("getCalendarLocaleProps(currentLocale, t)");
      totalCalendars += calendarMatches.length;
    }
    expect(totalCalendars).toBe(5);
  });
});
