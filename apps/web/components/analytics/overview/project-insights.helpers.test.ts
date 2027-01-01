/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import type { TChartData } from "@plane/types";
import {
  getProjectInsightsRadars,
  localizeProjectInsightsData,
  type TProjectInsightsDimensionKey,
} from "./project-insights.helpers";

type LocaleDict = Record<string, unknown>;

const currentDir = dirname(fileURLToPath(import.meta.url));
const localesRoot = resolve(currentDir, "../../../../../packages/i18n/src/locales");

function loadLocaleBundle(lang: "en" | "zh-CN"): LocaleDict {
  const namespaces = ["common", "insights", "reporting"] as const;
  return Object.assign(
    {},
    ...namespaces.map((ns) => JSON.parse(readFileSync(resolve(localesRoot, lang, `${ns}.json`), "utf8")) as LocaleDict)
  );
}

const bundles: Record<"en" | "zh-CN", LocaleDict> = {
  en: loadLocaleBundle("en"),
  "zh-CN": loadLocaleBundle("zh-CN"),
};

function resolveKey(obj: LocaleDict, key: string): string {
  const parts = key.split(".");
  let current: unknown = obj;
  for (const part of parts) {
    if (current && typeof current === "object" && Object.prototype.hasOwnProperty.call(current, part)) {
      current = (current as LocaleDict)[part];
    } else {
      throw new Error(`Missing translation key: ${key}`);
    }
  }
  if (typeof current !== "string") {
    throw new Error(`Non-string translation key: ${key}`);
  }
  return current;
}

const makeTranslator = (lang: "en" | "zh-CN") => (key: TProjectInsightsDimensionKey) => resolveKey(bundles[lang], key);

describe("Batch U runtime regression: ProjectInsights 7 stable dimensions", () => {
  const realApiPayload: TChartData<string, string>[] = [
    { key: "work_items", name: "Work Items", count: 42 },
    { key: "cycles", name: "Cycles", count: 5 },
    { key: "modules", name: "Modules", count: 3 },
    { key: "intake", name: "Intake", count: 7 },
    { key: "members", name: "Members", count: 11 },
    { key: "pages", name: "Pages", count: 9 },
    { key: "views", name: "Views", count: 4 },
  ];

  it("localizes all 7 real API keys in zh-CN and en, preserves Intake brand name, order, keys, counts, and count series", () => {
    const tZh = makeTranslator("zh-CN");
    const tEn = makeTranslator("en");

    const zhData = localizeProjectInsightsData(realApiPayload, tZh);
    assert.deepEqual(
      zhData.map((item) => ({ key: item.key, name: item.name, count: item.count })),
      [
        { key: "work_items", name: "工作项", count: 42 },
        { key: "cycles", name: "周期", count: 5 },
        { key: "modules", name: "模块", count: 3 },
        { key: "intake", name: "Intake", count: 7 },
        { key: "members", name: "成员", count: 11 },
        { key: "pages", name: "页面", count: 9 },
        { key: "views", name: "视图", count: 4 },
      ]
    );

    const enData = localizeProjectInsightsData(realApiPayload, tEn);
    assert.deepEqual(
      enData.map((item) => ({ key: item.key, name: item.name, count: item.count })),
      [
        { key: "work_items", name: "Work items", count: 42 },
        { key: "cycles", name: "Cycles", count: 5 },
        { key: "modules", name: "Modules", count: 3 },
        { key: "intake", name: "Intake", count: 7 },
        { key: "members", name: "Members", count: 11 },
        { key: "pages", name: "Pages", count: 9 },
        { key: "views", name: "Views", count: 4 },
      ]
    );

    // Original input is never mutated
    assert.equal(realApiPayload[0].name, "Work Items");

    // #24 count radar series remains intact
    assert.equal(getProjectInsightsRadars(resolveKey(bundles["zh-CN"], "reporting.analytics.count"))[0].name, "数量");
    assert.equal(getProjectInsightsRadars(resolveKey(bundles.en, "reporting.analytics.count"))[0].name, "Count");
  });

  it("falls back to raw name for unknown keys (including priority keys like urgent) and never matches by English name", () => {
    const tZh = makeTranslator("zh-CN");
    const mixedPayload: TChartData<string, string>[] = [
      { key: "urgent", name: "Urgent", count: 2 },
      { key: "custom_dimension", name: "Work Items", count: 6 },
      { key: "constructor", name: "Constructor Metric", count: 1 },
      { key: "work_items", name: "Work Items", count: 10 },
    ];

    const localized = localizeProjectInsightsData(mixedPayload, tZh);
    assert.deepEqual(
      localized.map((item) => ({ key: item.key, name: item.name, count: item.count })),
      [
        { key: "urgent", name: "Urgent", count: 2 },
        { key: "custom_dimension", name: "Work Items", count: 6 },
        { key: "constructor", name: "Constructor Metric", count: 1 },
        { key: "work_items", name: "工作项", count: 10 },
      ]
    );
  });
});
