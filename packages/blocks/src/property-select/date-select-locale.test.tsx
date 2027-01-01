/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TLanguage } from "@plane/i18n";
import enCalendar from "../../../i18n/src/locales/en/calendar.json";
import enCommon from "../../../i18n/src/locales/en/common.json";
import zhCnCalendar from "../../../i18n/src/locales/zh-CN/calendar.json";
import zhCnCommon from "../../../i18n/src/locales/zh-CN/common.json";
import { DateRangeSelect } from "./date-range-select";
import { DateSelect } from "./date-select";

type LocaleDict = Record<string, unknown>;

const bundles: Record<TLanguage, LocaleDict> = {
  en: { ...enCommon, ...enCalendar },
  "zh-CN": { ...zhCnCommon, ...zhCnCalendar },
};

function resolveTranslation(lang: TLanguage, key: string, params?: Record<string, unknown>): string {
  const parts = key.split(".");
  let current: unknown = bundles[lang];
  for (const part of parts) {
    if (current && typeof current === "object" && part in (current as LocaleDict)) {
      current = (current as LocaleDict)[part];
    } else {
      return key;
    }
  }
  let text = typeof current === "string" ? current : key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replaceAll(`{${k}}`, String(v));
    }
  }
  return text;
}

let mockLocale: TLanguage = "zh-CN";

vi.mock("@plane/i18n", () => ({
  useTranslation: () => ({
    currentLocale: mockLocale,
    t: (key: string, params?: Record<string, unknown>) => resolveTranslation(mockLocale, key, params),
    changeLanguage: vi.fn(),
    languages: [
      { label: "English", value: "en" },
      { label: "简体中文", value: "zh-CN" },
    ],
  }),
}));

const popup = () => within(document.body);

describe("DateSelect & DateRangeSelect zh-CN/en localization (Batch L)", () => {
  afterEach(() => {
    mockLocale = "zh-CN";
    document.documentElement.lang = "";
  });

  it("renders natural Chinese date order on initial zh-CN mount and switches dynamically between zh-CN and en without relying on document.lang", () => {
    // Deliberately set document.documentElement.lang to the opposite language to ensure active i18n state wins
    document.documentElement.lang = "en";
    mockLocale = "zh-CN";

    const { rerender } = render(
      <DateSelect value={new Date(2027, 0, 2)} onChange={vi.fn()} variant="select-md" placeholder="选择日期" />
    );
    const zhTrigger = screen.getByRole("button", { name: "2027年1月2日" });
    expect(zhTrigger).toBeDefined();
    expect(zhTrigger.textContent).not.toMatch(/Jan|1月 02, 2027/);

    // Switch to en dynamically
    document.documentElement.lang = "zh-CN";
    mockLocale = "en";
    rerender(<DateSelect value={new Date(2027, 0, 2)} onChange={vi.fn()} variant="select-md" placeholder="Set date" />);
    expect(screen.getByRole("button", { name: "Jan 02, 2027" })).toBeDefined();

    // Switch back to zh-CN
    mockLocale = "zh-CN";
    rerender(<DateSelect value={new Date(2027, 0, 2)} onChange={vi.fn()} variant="select-md" placeholder="选择日期" />);
    expect(screen.getByRole("button", { name: "2027年1月2日" })).toBeDefined();
  });

  it("handles leap days (2024-02-29 and 2028-02-29), explicit numeric formats, custom formats, and readonly disabled mode", async () => {
    const user = userEvent.setup();
    mockLocale = "zh-CN";

    const { rerender } = render(
      <DateSelect value={new Date(2024, 1, 29)} onChange={vi.fn()} variant="select-md" placeholder="选择日期" />
    );
    expect(screen.getByRole("button", { name: "2024年2月29日" })).toBeDefined();

    // Leap day 2028 with explicit numeric format stays numeric
    rerender(
      <DateSelect
        value={new Date(2028, 1, 29)}
        onChange={vi.fn()}
        variant="select-md"
        formatToken="dd/MM/yyyy"
        placeholder="选择日期"
      />
    );
    expect(screen.getByRole("button", { name: "29/02/2028" })).toBeDefined();

    // Custom format uses zhCN locale
    rerender(
      <DateSelect
        value={new Date(2028, 1, 29)}
        onChange={vi.fn()}
        variant="select-md"
        formatToken="yyyy年M月d日 EEEE"
        placeholder="选择日期"
      />
    );
    expect(screen.getByRole("button", { name: "2028年2月29日 星期二" })).toBeDefined();

    // Disabled / readonly mode displays localized date and does not open calendar
    rerender(
      <DateSelect
        value={new Date(2028, 1, 29)}
        onChange={vi.fn()}
        variant="select-md"
        disabled
        placeholder="选择日期"
      />
    );
    const disabledTrigger = screen.getByRole("button", { name: "2028年2月29日" });
    expect(disabledTrigger.hasAttribute("disabled")).toBe(true);
    await user.click(disabledTrigger);
    expect(popup().queryByRole("button", { name: "前往上个月" })).toBeNull();
  });

  it("localizes DateRangeSelect for same-month, cross-month, cross-year, half-open ranges, and preserves explicit numeric merges", () => {
    mockLocale = "zh-CN";

    // Same month
    const { rerender } = render(
      <DateRangeSelect
        value={{ from: new Date(2025, 5, 10), to: new Date(2025, 5, 24) }}
        onChange={vi.fn()}
        variant="select-md"
        placeholder="选择日期范围"
        mergeDates
      />
    );
    expect(screen.getByRole("button", { name: "2025年6月10日 - 24日" })).toBeDefined();

    // Same year, different month
    rerender(
      <DateRangeSelect
        value={{ from: new Date(2025, 0, 24), to: new Date(2025, 1, 2) }}
        onChange={vi.fn()}
        variant="select-md"
        placeholder="选择日期范围"
        mergeDates
      />
    );
    expect(screen.getByRole("button", { name: "2025年1月24日 - 2月2日" })).toBeDefined();

    // Cross-year
    rerender(
      <DateRangeSelect
        value={{ from: new Date(2024, 11, 24), to: new Date(2025, 0, 2) }}
        onChange={vi.fn()}
        variant="select-md"
        placeholder="选择日期范围"
        mergeDates
      />
    );
    expect(screen.getByRole("button", { name: "2024年12月24日 - 2025年1月2日" })).toBeDefined();

    // Half-open: start only
    rerender(
      <DateRangeSelect
        value={{ from: new Date(2025, 5, 10), to: null }}
        onChange={vi.fn()}
        variant="select-md"
        placeholder="选择日期范围"
        mergeDates
      />
    );
    expect(screen.getByRole("button", { name: "2025年6月10日" })).toBeDefined();

    // Half-open: end only
    rerender(
      <DateRangeSelect
        value={{ from: null, to: new Date(2025, 5, 24) }}
        onChange={vi.fn()}
        variant="select-md"
        placeholder="选择日期范围"
        mergeDates
      />
    );
    expect(screen.getByRole("button", { name: "2025年6月24日" })).toBeDefined();

    // Explicit numeric format remains unchanged under zh-CN
    rerender(
      <DateRangeSelect
        value={{ from: new Date(2025, 5, 10), to: new Date(2025, 5, 24) }}
        onChange={vi.fn()}
        variant="select-md"
        formatToken="yyyy/MM/dd"
        placeholder="选择日期范围"
        mergeDates
      />
    );
    expect(screen.getByRole("button", { name: "2025/06/10 - 24" })).toBeDefined();
  });

  it("localizes dropdown Calendar month/year/weekdays, navigation & accessibility labels, clear action, and preserves weekStartsOn in zh-CN", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    mockLocale = "zh-CN";

    render(
      <DateSelect
        value={new Date(2025, 5, 15)}
        onChange={onChange}
        variant="select-md"
        placeholder="选择日期"
        weekStartsOn={0}
        clearable
      />
    );

    await user.click(screen.getByRole("button", { name: "2025年6月15日" }));

    // Clear button uses translated common.clear
    expect(popup().getByRole("button", { name: "清除" })).toBeDefined();

    // Previous / Next month aria-labels
    expect(popup().getByRole("button", { name: "前往上个月" })).toBeDefined();
    expect(popup().getByRole("button", { name: "前往下个月" })).toBeDefined();

    // Month & year caption switches
    expect(popup().getByRole("button", { name: "选择年份, 2025" })).toBeDefined();
    const monthSwitch = popup().getByRole("button", { name: "选择月份, 六月" });
    expect(monthSwitch).toBeDefined();

    // Weekday headers respect weekStartsOn={0} (Sunday first) and are in Chinese
    const weekdayCells = Array.from(document.body.querySelectorAll("thead th"));
    expect(weekdayCells.map((el) => el.textContent?.trim())).toEqual(["日", "一", "二", "三", "四", "五", "六"]);
    expect(weekdayCells.map((el) => el.getAttribute("aria-label"))).toEqual([
      "星期日",
      "星期一",
      "星期二",
      "星期三",
      "星期四",
      "星期五",
      "星期六",
    ]);

    // Selected day button has localized aria-label with "已选择"
    expect(popup().getByRole("button", { name: "2025年6月15日 星期日，已选择" })).toBeDefined();

    // Switch to months view and verify Chinese month-view & year-nav aria-labels
    await user.click(monthSwitch);
    expect(popup().getByRole("group", { name: "选择 2025 年的月份" })).toBeDefined();
    expect(popup().getByRole("button", { name: "上一年" })).toBeDefined();
    expect(popup().getByRole("button", { name: "下一年" })).toBeDefined();

    // Switch to years view and verify 12-year page aria-labels
    await user.click(popup().getByRole("button", { name: "选择年份, 2025" }));
    expect(popup().getByRole("group", { name: "选择 2020 至 2031 年" })).toBeDefined();
    expect(popup().getByRole("button", { name: "前 12 年" })).toBeDefined();
    expect(popup().getByRole("button", { name: "后 12 年" })).toBeDefined();

    // Clear resets value to null
    await user.click(popup().getByRole("button", { name: "清除" }));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("announces today's date in Chinese inside the Calendar day button aria-label", async () => {
    const user = userEvent.setup();
    mockLocale = "zh-CN";
    const today = new Date();

    render(
      <DateSelect value={null} onChange={vi.fn()} variant="select-md" placeholder="选择日期" defaultMonth={today} />
    );

    await user.click(screen.getByRole("button", { name: "选择日期" }));
    expect(popup().getByRole("button", { name: /^今天，\d{4}年\d{1,2}月\d{1,2}日/ })).toBeDefined();
  });

  it("covers propel Calendar month/year/12-year labels in DateRangeSelect (zh-CN) and preserves English labels in en", async () => {
    const user = userEvent.setup();
    mockLocale = "zh-CN";

    const { rerender } = render(
      <DateRangeSelect
        value={{ from: new Date(2025, 5, 10), to: new Date(2025, 5, 24) }}
        onChange={vi.fn()}
        variant="select-md"
        placeholder="选择日期范围"
        mergeDates
      />
    );

    await user.click(screen.getByRole("button", { name: "2025年6月10日 - 24日" }));
    expect(popup().getByRole("button", { name: "前往上个月" })).toBeDefined();
    expect(popup().getByRole("button", { name: "前往下个月" })).toBeDefined();
    await user.click(popup().getByRole("button", { name: "选择月份, 六月" }));
    expect(popup().getByRole("group", { name: "选择 2025 年的月份" })).toBeDefined();
    expect(popup().getByRole("button", { name: "上一年" })).toBeDefined();
    expect(popup().getByRole("button", { name: "下一年" })).toBeDefined();
    await user.click(popup().getByRole("button", { name: "选择年份, 2025" }));
    expect(popup().getByRole("group", { name: "选择 2020 至 2031 年" })).toBeDefined();
    expect(popup().getByRole("button", { name: "前 12 年" })).toBeDefined();
    expect(popup().getByRole("button", { name: "后 12 年" })).toBeDefined();

    // Switch to English and verify all propel Calendar labels render in English
    mockLocale = "en";
    rerender(
      <DateRangeSelect
        value={{ from: new Date(2025, 5, 10), to: new Date(2025, 5, 24) }}
        onChange={vi.fn()}
        variant="select-md"
        placeholder="Select date range"
        mergeDates
      />
    );
    expect(popup().getByRole("group", { name: "Choose year from 2020 to 2031" })).toBeDefined();
    expect(popup().getByRole("button", { name: "Previous 12 years" })).toBeDefined();
    expect(popup().getByRole("button", { name: "Next 12 years" })).toBeDefined();
  });
});
