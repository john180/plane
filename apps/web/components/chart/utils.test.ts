/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  ChartXAxisDateGrouping,
  DATE_AFTER_FILTER_OPTIONS,
  DATE_BEFORE_FILTER_OPTIONS,
  PROJECT_CREATED_AT_FILTER_OPTIONS,
} from "@plane/constants";
import type { TChart } from "@plane/types";
import { ChartXAxisProperty } from "@plane/types";
import { getAppliedDateFilterLabel } from "../common/applied-filters/date-utils";
import { parseChartData } from "./utils";

type LocaleDict = Record<string, unknown>;

const currentDir = dirname(fileURLToPath(import.meta.url));
const localesRoot = resolve(currentDir, "../../../../packages/i18n/src/locales");

function loadLocaleBundle(lang: "en" | "zh-CN"): LocaleDict {
  const namespaces = ["common", "workspace", "reporting"] as const;
  return Object.assign(
    {},
    ...namespaces.map((ns) => JSON.parse(readFileSync(resolve(localesRoot, lang, `${ns}.json`), "utf8")) as LocaleDict)
  );
}

const bundles: Record<"en" | "zh-CN", LocaleDict> = {
  en: loadLocaleBundle("en"),
  "zh-CN": loadLocaleBundle("zh-CN"),
};

let activeLocale: "en" | "zh-CN" = "en";
const originalDocument = globalThis.document;

function setRuntimeLocale(lang: "en" | "zh-CN") {
  activeLocale = lang;
  (globalThis as unknown as { document: { documentElement: { lang: string } } }).document = {
    documentElement: { lang },
  };
}

function resolveKey(obj: LocaleDict, key: string): string {
  const parts = key.split(".");
  let current: unknown = obj;
  for (const part of parts) {
    if (current && typeof current === "object" && part in (current as LocaleDict)) {
      current = (current as LocaleDict)[part];
    } else {
      return key;
    }
  }
  return typeof current === "string" ? current : key;
}

const translate = (key: string, params?: Record<string, string | number>): string => {
  let text = resolveKey(bundles[activeLocale], key);
  if (params) {
    for (const [paramKey, paramValue] of Object.entries(params)) {
      text = text.replaceAll(`{${paramKey}}`, String(paramValue));
    }
  }
  return text;
};

describe("Batch H runtime regression: applied date chips and analytics chart localization", () => {
  after(() => {
    if (originalDocument === undefined) {
      delete (globalThis as unknown as { document?: unknown }).document;
    } else {
      (globalThis as unknown as { document: Document }).document = originalDocument;
    }
  });

  it("localizes applied date filter chip labels for presets and custom dates and preserves raw filter values across language switches", () => {
    const allOptions = [
      ...DATE_BEFORE_FILTER_OPTIONS,
      ...DATE_AFTER_FILTER_OPTIONS,
      ...PROJECT_CREATED_AT_FILTER_OPTIONS,
    ];
    const rawValues = [
      "1_weeks;after;fromnow",
      "1_months;before;fromnow",
      "last_7_days;custom;custom",
      "2026-03-15;after",
      "2026-03-15;before",
    ];
    const snapshot = [...rawValues];

    setRuntimeLocale("en");
    assert.equal(getAppliedDateFilterLabel("1_weeks;after;fromnow", translate, allOptions), "1 week from now");
    assert.equal(getAppliedDateFilterLabel("1_months;before;fromnow", translate, allOptions), "1 month ago");
    assert.equal(
      getAppliedDateFilterLabel("last_7_days;custom;custom", translate, PROJECT_CREATED_AT_FILTER_OPTIONS),
      "Last 7 days"
    );
    assert.equal(getAppliedDateFilterLabel("2026-03-15;after", translate, allOptions), "After Mar 15, 2026");
    assert.equal(getAppliedDateFilterLabel("2026-03-15;before", translate, allOptions), "Before Mar 15, 2026");

    setRuntimeLocale("zh-CN");
    assert.equal(getAppliedDateFilterLabel("1_weeks;after;fromnow", translate, allOptions), "1 周后");
    assert.equal(getAppliedDateFilterLabel("1_months;before;fromnow", translate, allOptions), "1 个月前");
    assert.equal(
      getAppliedDateFilterLabel("last_7_days;custom;custom", translate, PROJECT_CREATED_AT_FILTER_OPTIONS),
      "最近 7 天"
    );
    assert.equal(getAppliedDateFilterLabel("2026-03-15;after", translate, allOptions), "晚于 2026年3月15日");
    assert.equal(getAppliedDateFilterLabel("2026-03-15;before", translate, allOptions), "早于 2026年3月15日");

    // Switching back to en updates labels dynamically without mutating raw filter values
    setRuntimeLocale("en");
    assert.equal(
      getAppliedDateFilterLabel("last_7_days;custom;custom", translate, PROJECT_CREATED_AT_FILTER_OPTIONS),
      "Last 7 days"
    );
    assert.deepEqual(rawValues, snapshot);
  });

  it("localizes chart Week date grouping and none/null values without leaking 'Week' in zh-CN", () => {
    const rawChart = {
      data: [
        { key: "2026-03-15", name: "2026-03-15", count: 5 },
        { key: "none", name: "none", count: 2 },
      ],
      schema: {},
    } as unknown as TChart;

    setRuntimeLocale("en");
    const enParsed = parseChartData(
      rawChart,
      ChartXAxisProperty.CREATED_AT,
      undefined,
      ChartXAxisDateGrouping.WEEK,
      translate
    );
    assert.equal(enParsed.data[0].name, "Mar, Week 3");
    assert.equal(enParsed.data[1].name, "None");
    assert.equal(enParsed.data[0].key, "2026-03-15");

    setRuntimeLocale("zh-CN");
    const zhParsed = parseChartData(
      rawChart,
      ChartXAxisProperty.CREATED_AT,
      undefined,
      ChartXAxisDateGrouping.WEEK,
      translate
    );
    assert.match(String(zhParsed.data[0].name), /3月|三月/);
    assert.match(String(zhParsed.data[0].name), /第 3 周/);
    assert.doesNotMatch(String(zhParsed.data[0].name), /\bWeek\b/);
    assert.equal(zhParsed.data[1].name, "无");
    assert.equal(zhParsed.data[0].key, "2026-03-15");
    // Original input remains unmutated
    assert.equal(rawChart.data[0].name, "2026-03-15");
  });

  it("localizes priority and state_groups on xAxis and groupBy while preserving data keys, schema keys, and user-defined names", () => {
    const priorityChart = {
      data: [
        { key: "urgent", name: "urgent", count: 4, started: 2, completed: 2 },
        { key: "high", name: "high", count: 3, started: 3, completed: 0 },
        { key: "none", name: "none", count: 1, started: 0, completed: 1 },
      ],
      schema: {
        started: "started",
        completed: "completed",
      },
    } as unknown as TChart;

    setRuntimeLocale("zh-CN");
    const zhChart = parseChartData(
      priorityChart,
      ChartXAxisProperty.PRIORITY,
      ChartXAxisProperty.STATE_GROUPS,
      undefined,
      translate
    );

    // Display labels are localized
    assert.deepEqual(
      zhChart.data.map((d) => d.name),
      ["紧急", "高", "无"]
    );
    assert.equal(zhChart.schema.started, "进行中");
    assert.equal(zhChart.schema.completed, "已完成");

    // Business keys (for colors, bar series, and CSV export keys) remain untouched
    assert.deepEqual(
      zhChart.data.map((d) => d.key),
      ["urgent", "high", "none"]
    );
    assert.deepEqual(Object.keys(zhChart.schema), ["started", "completed"]);

    // Switching back to en updates labels dynamically
    setRuntimeLocale("en");
    const enChart = parseChartData(
      priorityChart,
      ChartXAxisProperty.PRIORITY,
      ChartXAxisProperty.STATE_GROUPS,
      undefined,
      translate
    );
    assert.deepEqual(
      enChart.data.map((d) => d.name),
      ["Urgent", "High", "None"]
    );
    assert.equal(enChart.schema.started, "Started");
    assert.equal(enChart.schema.completed, "Completed");

    // User-defined names (e.g., custom state names) are never translated
    const customStateChart = {
      data: [{ key: "state-1", name: "QA Review", count: 7 }],
      schema: { "label-1": "Customer Bug" },
    } as unknown as TChart;
    setRuntimeLocale("zh-CN");
    const parsedCustom = parseChartData(
      customStateChart,
      ChartXAxisProperty.STATES,
      ChartXAxisProperty.LABELS,
      undefined,
      translate
    );
    assert.equal(parsedCustom.data[0].name, "QA Review");
    assert.equal(parsedCustom.schema["label-1"], "Customer Bug");
  });

  it("localizes backend null-sentinel buckets (ASSIGNEES -> Unassigned, other dimensions -> None) without touching user entities named 'None'", () => {
    const ungroupedAssignees = {
      data: [
        { key: "user-1", name: "Alice", count: 5 },
        { key: "None", name: "None", count: 3 },
      ],
      schema: {},
    } as unknown as TChart;

    setRuntimeLocale("zh-CN");
    const zhAssignees = parseChartData(
      ungroupedAssignees,
      ChartXAxisProperty.ASSIGNEES,
      undefined,
      undefined,
      translate
    );
    assert.deepEqual(
      zhAssignees.data.map((d) => ({ key: d.key, name: d.name })),
      [
        { key: "user-1", name: "Alice" },
        { key: "None", name: "未分配" },
      ]
    );

    setRuntimeLocale("en");
    const enAssignees = parseChartData(
      ungroupedAssignees,
      ChartXAxisProperty.ASSIGNEES,
      undefined,
      undefined,
      translate
    );
    assert.deepEqual(
      enAssignees.data.map((d) => ({ key: d.key, name: d.name })),
      [
        { key: "user-1", name: "Alice" },
        { key: "None", name: "Unassigned" },
      ]
    );

    // Grouped chart: x_axis=LABELS with null bucket + group_by=ASSIGNEES with null bucket + real label literally named "None"
    const groupedChart = {
      data: [
        { key: "none", name: "None", count: 4, none: 2, "user-1": 2 },
        { key: "label-uuid-1", name: "None", count: 1, none: 1, "user-1": 0 },
      ],
      schema: {
        none: "None",
        "user-1": "Alice",
      },
    } as unknown as TChart;

    setRuntimeLocale("zh-CN");
    const zhGrouped = parseChartData(
      groupedChart,
      ChartXAxisProperty.LABELS,
      ChartXAxisProperty.ASSIGNEES,
      undefined,
      translate
    );
    assert.equal(zhGrouped.data[0].key, "none");
    assert.equal(zhGrouped.data[0].name, "无");
    // Real user label with UUID key and name "None" is preserved verbatim
    assert.equal(zhGrouped.data[1].key, "label-uuid-1");
    assert.equal(zhGrouped.data[1].name, "None");
    assert.equal(zhGrouped.schema.none, "未分配");
    assert.equal(zhGrouped.schema["user-1"], "Alice");

    // Non-assignee group_by null bucket uses "无" / "None"
    const groupedByCycle = {
      data: [{ key: "cycle-1", name: "Sprint 1", count: 3, none: 3 }],
      schema: { none: "None" },
    } as unknown as TChart;
    const zhCycleGroup = parseChartData(
      groupedByCycle,
      ChartXAxisProperty.CYCLES,
      ChartXAxisProperty.MODULES,
      undefined,
      translate
    );
    assert.equal(zhCycleGroup.schema.none, "无");
    setRuntimeLocale("en");
    const enCycleGroup = parseChartData(
      groupedByCycle,
      ChartXAxisProperty.CYCLES,
      ChartXAxisProperty.MODULES,
      undefined,
      translate
    );
    assert.equal(enCycleGroup.schema.none, "None");
  });

  it("formats cross-year chart MONTH grouping naturally in zh-CN and preserves English format", () => {
    const crossYearChart = {
      data: [{ key: "2024-01-15", name: "2024-01-15", count: 3 }],
      schema: {},
    } as unknown as TChart;

    setRuntimeLocale("zh-CN");
    const zhParsed = parseChartData(
      crossYearChart,
      ChartXAxisProperty.CREATED_AT,
      undefined,
      ChartXAxisDateGrouping.MONTH,
      translate
    );
    assert.equal(zhParsed.data[0].name, "2024年1月");

    // Explicit locale override works even when document.lang differs
    const explicitEn = parseChartData(
      crossYearChart,
      ChartXAxisProperty.CREATED_AT,
      undefined,
      ChartXAxisDateGrouping.MONTH,
      translate,
      "en"
    );
    assert.equal(explicitEn.data[0].name, "Jan, 2024");
  });
});
