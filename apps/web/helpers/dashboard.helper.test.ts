/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { EDurationFilters, ISSUE_PRIORITIES } from "@plane/constants";
import { i18nInstance, initPromise, setLanguage } from "@plane/i18n";
import { filterPowerKCommand, getPowerKCommandKeywords } from "../components/power-k/ui/renderer/bilingual-search";
import { getDurationFilterDropdownLabel } from "./dashboard.helper";

describe("Batch P web helpers (dashboard duration & Power K priority search)", () => {
  afterEach(async () => {
    await initPromise;
    await setLanguage("en");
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

  it("supports Power K bilingual search for all 5 priorities when switching languages", async () => {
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
  });
});
