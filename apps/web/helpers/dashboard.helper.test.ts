/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { EDurationFilters, ISSUE_PRIORITIES, MONTHS_LIST } from "@plane/constants";
import { i18nInstance, initPromise, loadLanguageNamespace, setLanguage } from "@plane/i18n";
import { filterPowerKCommand, getPowerKCommandKeywords } from "../components/power-k/ui/renderer/bilingual-search";
import { getDurationFilterDropdownLabel } from "./dashboard.helper";

describe("Batch P web helpers (dashboard duration & Power K priority search)", () => {
  afterEach(async () => {
    await initPromise;
    await setLanguage("en");
  });

  it("matches all 5 priorities by zh-CN and en keywords on genuine English cold start", async () => {
    await initPromise;

    // Verify genuine English cold start before any setLanguage("zh-CN") call
    assert.equal(i18nInstance.language, "en");
    assert.equal(i18nInstance.hasResourceBundle("zh-CN", "work-item-activity"), false);
    assert.equal(i18nInstance.hasResourceBundle("zh-CN", "common"), false);

    const safeTranslate = (key: string, options?: { lng?: string }) => {
      if (options?.lng) {
        if (!i18nInstance.exists(key, { lng: options.lng, fallbackLng: false })) return "";
        return i18nInstance.t(key, { lng: options.lng, fallbackLng: false });
      }
      return i18nInstance.t(key);
    };

    // First render happens BEFORE zh-CN bundle is loaded: must not pollute i18next-icu cache
    for (const priority of ISSUE_PRIORITIES) {
      const label = i18nInstance.t(priority.i18n_title);
      const preLoadKeywords = getPowerKCommandKeywords(priority.i18n_title, label, [priority.key], safeTranslate);
      assert.equal(filterPowerKCommand(label, label, preLoadKeywords), 1);
    }

    // Mirrors PowerKWorkItemPrioritiesMenu mount-time targeted load
    await loadLanguageNamespace("zh-CN", "work-item-activity");

    // Global active language stays English and unrelated zh-CN namespaces stay unloaded
    assert.equal(i18nInstance.language, "en");
    assert.equal(i18nInstance.hasResourceBundle("zh-CN", "work-item-activity"), true);
    assert.equal(i18nInstance.hasResourceBundle("zh-CN", "common"), false);
    assert.equal(i18nInstance.hasResourceBundle("zh-CN", "dashboard"), false);

    const expected: Array<[string, string, string]> = [
      ["urgent", "Urgent", "紧急"],
      ["high", "High", "高"],
      ["medium", "Medium", "中"],
      ["low", "Low", "低"],
      ["none", "None", "无"],
    ];

    assert.deepEqual(
      ISSUE_PRIORITIES.map((p) => p.key),
      expected.map(([key]) => key)
    );

    for (const [index, [priorityKey, expectedEn, expectedZh]] of expected.entries()) {
      const priority = ISSUE_PRIORITIES[index];
      const label = i18nInstance.t(priority.i18n_title);
      const keywords = getPowerKCommandKeywords(priority.i18n_title, label, [priority.key], safeTranslate);

      assert.equal(priority.key, priorityKey);
      assert.equal(label, expectedEn);
      assert.equal(filterPowerKCommand(label, expectedZh, keywords), 1);
      assert.equal(filterPowerKCommand(label, expectedEn, keywords), 1);
      assert.equal(filterPowerKCommand(label, priorityKey, keywords), 1);
      assert.equal(filterPowerKCommand(label, "unrelated-query", keywords), 0);
    }

    // Switching to zh-CN after pre-load keyword calls must display real Chinese (no stale ICU fallback)
    await setLanguage("zh-CN");
    assert.equal(i18nInstance.t("work_item_activity.priority.urgent"), "紧急");
    await setLanguage("en");
    assert.equal(i18nInstance.t("work_item_activity.priority.urgent"), "Urgent");
  });

  it("returns localized duration labels and custom date range prefixes in en and zh-CN", async () => {
    await initPromise;

    await setLanguage("en");
    assert.equal(getDurationFilterDropdownLabel(EDurationFilters.NONE, []), "All time");
    assert.equal(getDurationFilterDropdownLabel(EDurationFilters.TODAY, []), "Due today");
    assert.equal(getDurationFilterDropdownLabel(EDurationFilters.THIS_WEEK, []), "Due this week");
    assert.equal(getDurationFilterDropdownLabel(EDurationFilters.THIS_MONTH, []), "Due this month");
    assert.equal(getDurationFilterDropdownLabel(EDurationFilters.THIS_YEAR, []), "Due this year");
    assert.match(getDurationFilterDropdownLabel(EDurationFilters.CUSTOM, ["2026-03-10;after"]), /After/);
    assert.match(getDurationFilterDropdownLabel(EDurationFilters.CUSTOM, ["2026-03-10;before"]), /Before/);
    assert.equal(getDurationFilterDropdownLabel(EDurationFilters.CUSTOM, []), "");

    await setLanguage("zh-CN");
    assert.equal(getDurationFilterDropdownLabel(EDurationFilters.NONE, []), "全部时间");
    assert.equal(getDurationFilterDropdownLabel(EDurationFilters.TODAY, []), "今日截止");
    assert.equal(getDurationFilterDropdownLabel(EDurationFilters.THIS_WEEK, []), "本周截止");
    assert.equal(getDurationFilterDropdownLabel(EDurationFilters.THIS_MONTH, []), "本月截止");
    assert.equal(getDurationFilterDropdownLabel(EDurationFilters.THIS_YEAR, []), "今年截止");
    assert.match(getDurationFilterDropdownLabel(EDurationFilters.CUSTOM, ["2026-03-10;after"]), /晚于/);
    assert.match(getDurationFilterDropdownLabel(EDurationFilters.CUSTOM, ["2026-03-10;before"]), /早于/);
  });

  it("supports Power K bilingual search for all 5 priorities when hot-switching languages", async () => {
    await initPromise;

    await setLanguage("zh-CN");
    for (const [index, [enQuery, zhQuery]] of [
      ["urgent", "紧急"],
      ["high", "高"],
      ["medium", "中"],
      ["low", "低"],
      ["none", "无"],
    ].entries()) {
      const priority = ISSUE_PRIORITIES[index];
      const label = i18nInstance.t(priority.i18n_title);
      const keywords = getPowerKCommandKeywords(priority.i18n_title, label, [priority.key], (key, options) =>
        i18nInstance.t(key, options)
      );

      assert.equal(label, zhQuery);
      assert.equal(filterPowerKCommand(label, zhQuery, keywords), 1);
      assert.equal(filterPowerKCommand(label, enQuery, keywords), 1);
    }

    await setLanguage("en");
    for (const [index, [enQuery, zhQuery]] of [
      ["Urgent", "紧急"],
      ["High", "高"],
      ["Medium", "中"],
      ["Low", "低"],
      ["None", "无"],
    ].entries()) {
      const priority = ISSUE_PRIORITIES[index];
      const label = i18nInstance.t(priority.i18n_title);
      const keywords = getPowerKCommandKeywords(priority.i18n_title, label, [priority.key], (key, options) =>
        i18nInstance.t(key, options)
      );

      assert.equal(label, enQuery);
      assert.equal(filterPowerKCommand(label, zhQuery, keywords), 1);
      assert.equal(filterPowerKCommand(label, enQuery, keywords), 1);
    }
  });

  it("maps MONTHS_LIST entries 1..12 with stable i18n_title keys, selected state, and cross-year dates", () => {
    const entries = Object.entries(MONTHS_LIST);
    assert.equal(entries.length, 12);

    const stableKeys = entries.map(([, month]) => month.i18n_title);
    assert.equal(new Set(stableKeys).size, 12);

    const activeMonthDate = new Date(2026, 11, 1); // Dec 2026
    const mapped = entries.map(([monthKey, month]) => {
      const monthNumber = Number(monthKey);
      const monthIndex = monthNumber - 1;
      return {
        key: month.i18n_title,
        monthNumber,
        monthIndex,
        pressed: activeMonthDate.getMonth() === monthIndex,
        nextYearDate: new Date(activeMonthDate.getFullYear() + 1, monthIndex, 1),
        prevYearDate: new Date(activeMonthDate.getFullYear() - 1, monthIndex, 1),
      };
    });

    assert.deepEqual(
      mapped.map((m) => m.monthNumber),
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
    );
    assert.equal(mapped.filter((m) => m.pressed).length, 1);
    assert.equal(mapped[11].pressed, true);
    assert.equal(mapped[0].nextYearDate.getFullYear(), 2027);
    assert.equal(mapped[0].nextYearDate.getMonth(), 0);
    assert.equal(mapped[11].prevYearDate.getFullYear(), 2025);
    assert.equal(mapped[11].prevYearDate.getMonth(), 11);
  });
});
