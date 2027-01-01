/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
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

async function createCalendarI18n(lng: "en" | "zh-CN") {
  const instance = createInstance();
  await instance.use(new IcuConstructor()).init({
    lng,
    fallbackLng: "en",
    ns: ["calendar"],
    defaultNS: "calendar",
    keySeparator: ".",
    nsSeparator: false,
    interpolation: { escapeValue: false },
    resources: {
      en: { calendar: enCalendar },
      "zh-CN": { calendar: zhCalendar },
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
});
