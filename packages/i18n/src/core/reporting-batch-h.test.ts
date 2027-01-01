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
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { NAMESPACES } from "../constants/namespaces";
import enCommon from "../locales/en/common.json";
import enCycle from "../locales/en/cycle.json";
import enProject from "../locales/en/project.json";
import enReporting from "../locales/en/reporting.json";
import zhCnCommon from "../locales/zh-CN/common.json";
import zhCnCycle from "../locales/zh-CN/cycle.json";
import zhCnProject from "../locales/zh-CN/project.json";
import zhCnReporting from "../locales/zh-CN/reporting.json";
import { i18nInstance, initPromise, setLanguage } from "./index";

const require = createRequire(import.meta.url);
const ICU = require("i18next-icu") as { default?: new () => unknown } | (new () => unknown);
const IcuConstructor = (typeof ICU === "function" ? ICU : ICU.default) as new () => Parameters<
  ReturnType<typeof createInstance>["use"]
>[0];

async function createIcuReportingI18n(lng: "en" | "zh-CN") {
  const instance = createInstance();
  await instance.use(new IcuConstructor()).init({
    lng,
    fallbackLng: "en",
    ns: ["reporting"],
    defaultNS: "reporting",
    keySeparator: ".",
    nsSeparator: false,
    interpolation: { escapeValue: false },
    returnNull: false,
    returnEmptyString: false,
    returnObjects: false,
    resources: {
      en: { reporting: enReporting },
      "zh-CN": { reporting: zhCnReporting },
    },
  });
  return instance;
}

function collectLeafKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v as Record<string, unknown>, fullKey));
    } else {
      keys.push(fullKey);
    }
  }
  return keys.toSorted();
}

describe("Batch H: reporting namespace (views, filters, analytics, cycles, gantt)", () => {
  beforeAll(async () => {
    await initPromise;
  });

  afterAll(async () => {
    await setLanguage("en");
  });

  it("registers the reporting namespace in NAMESPACES", () => {
    expect(NAMESPACES).toContain("reporting");
  });

  it("maintains 100% key parity between en and zh-CN reporting locales", () => {
    const enKeys = collectLeafKeys(enReporting);
    const zhKeys = collectLeafKeys(zhCnReporting);
    expect(zhKeys).toEqual(enKeys);
    expect(enKeys.length).toBeGreaterThan(60);
  });

  it("loads the reporting namespace through the runtime i18nInstance in both en and zh-CN", async () => {
    await setLanguage("en");
    expect(i18nInstance.t("reporting.analytics.add_metric" as never)).toBe("Add metric");
    expect(i18nInstance.t("reporting.filters.all_applied" as never)).toBe("All filters applied");

    await setLanguage("zh-CN");
    expect(i18nInstance.t("reporting.analytics.add_metric" as never)).toBe("添加指标");
    expect(i18nInstance.t("reporting.filters.all_applied" as never)).toBe("已应用所有筛选条件");
  });

  it("switches cleanly between en and zh-CN for filters, presets, and plurals", async () => {
    const i18n = await createIcuReportingI18n("en");

    expect(i18n.t("reporting.filters.options_selected", { count: 1 })).toBe("1 option selected");
    expect(i18n.t("reporting.filters.options_selected", { count: 3 })).toBe("3 options selected");
    expect(i18n.t("reporting.filters.more_selected", { count: 2 })).toBe("+2 more");
    expect(i18n.t("reporting.filters.after_date", { date: "Jan 15, 2026" })).toBe("After Jan 15, 2026");
    expect(i18n.t("reporting.filters.date_presets.last_7_days")).toBe("Last 7 days");
    expect(i18n.t("reporting.filters.date_option_with_title", { title: "Due date", condition: "Before" })).toBe(
      "Due date Before"
    );

    await i18n.changeLanguage("zh-CN");

    expect(i18n.t("reporting.filters.options_selected", { count: 1 })).toBe("已选择 1 项");
    expect(i18n.t("reporting.filters.options_selected", { count: 3 })).toBe("已选择 3 项");
    expect(i18n.t("reporting.filters.more_selected", { count: 2 })).toBe("+2 项");
    expect(i18n.t("reporting.filters.after_date", { date: "2026年1月15日" })).toBe("晚于 2026年1月15日");
    expect(i18n.t("reporting.filters.date_presets.last_7_days")).toBe("最近 7 天");
    expect(i18n.t("reporting.filters.date_option_with_title", { title: "截止日期", condition: "早于" })).toBe(
      "截止日期（早于）"
    );
  });

  it("localizes analytics axes, metrics, durations, and modal headers", async () => {
    const i18n = await createIcuReportingI18n("zh-CN");

    expect(i18n.t("reporting.analytics.x_axis.cycle")).toBe("周期");
    expect(i18n.t("reporting.analytics.x_axis.module")).toBe("模块");
    expect(i18n.t("reporting.analytics.y_axis.work_item")).toBe("工作项");
    expect(i18n.t("reporting.analytics.y_axis.epic")).toBe("史诗");
    expect(i18n.t("reporting.analytics.duration_options.last_30_days")).toBe("最近 30 天");
    expect(i18n.t("reporting.analytics.analytics_for_in_scope", { title: "Sprint 1", scope: "Core" })).toBe(
      "Core 中的 Sprint 1 分析"
    );
  });

  it("localizes Gantt chart headers, quarters, weekdays, and messages", async () => {
    const i18n = await createIcuReportingI18n("zh-CN");

    expect(i18n.t("reporting.gantt.current")).toBe("当前");
    expect(i18n.t("reporting.gantt.week_number", { week: 12 })).toBe("第 12 周");
    expect(i18n.t("reporting.gantt.week_short", { week: 12 })).toBe("第12周");
    expect(i18n.t("reporting.gantt.quarter_short", { quarter: 2 })).toBe("Q2");
    expect(i18n.t("reporting.gantt.quarter_range.q1", { year: 2026 })).toBe("2026年1月 - 3月");
    expect(i18n.t("reporting.gantt.weekdays_narrow.mon")).toBe("一");
    expect(i18n.t("reporting.gantt.weekdays_narrow.sun")).toBe("日");
  });

  it("localizes cycles progress plurals and preserves DNT glossary in page titles", async () => {
    const i18n = await createIcuReportingI18n("zh-CN");

    expect(i18n.t("reporting.cycles.closed_work_items_progress", { closed: 3, total: 5 })).toBe("已关闭 3/5 个工作项");
    expect(i18n.t("reporting.cycles.work_items_count", { count: 4 })).toBe("4 个工作项");
    expect(i18n.t("reporting.cycles.cancelled_excluded", { count: 2 })).toBe("已从本报告中排除 2 个已取消的工作项。");
    expect(i18n.t("reporting.cycles.members_count", { count: 3 })).toBe("3 位成员");
    // DNT glossary: Active Cycles stays in English
    expect(i18n.t("reporting.page_titles.active_cycles", { workspace: "Acme" })).toBe("Acme - Active Cycles");
    expect(i18n.t("reporting.page_titles.archived_cycles", { project: "Plane" })).toBe("Plane - 已归档周期");
  });

  it("ensures all date filter option constants map to valid aligned keys in en and zh-CN with no missing-key fallback", async () => {
    const i18n = await createIcuReportingI18n("en");
    const currentDir = dirname(fileURLToPath(import.meta.url));
    const filterConstantsSource = readFileSync(resolve(currentDir, "../../../constants/src/filter.ts"), "utf8");

    expect(filterConstantsSource).not.toContain("date_filters.");

    const optionMatches = Array.from(
      filterConstantsSource.matchAll(/name:\s*"([^"]+)",\s*\n\s*i18n_name:\s*"([^"]+)",\s*\n\s*value:\s*"([^"]+)"/g)
    );
    expect(optionMatches.length).toBe(11);

    for (const [, name, i18nName] of optionMatches) {
      expect(i18nName).toBeTruthy();
      expect(i18nName.startsWith("date_filters.")).toBe(false);
      expect(i18n.exists(i18nName, { lng: "en" })).toBe(true);
      expect(i18n.exists(i18nName, { lng: "zh-CN" })).toBe(true);

      const enLabel = i18n.t(i18nName, { lng: "en" });
      const zhLabel = i18n.t(i18nName, { lng: "zh-CN" });

      expect(enLabel).toBe(name);
      expect(enLabel).not.toBe(i18nName);
      expect(zhLabel).not.toBe(i18nName);
      expect(zhLabel).not.toBe(enLabel);
      expect(zhLabel.trim().length).toBeGreaterThan(0);
    }

    // Verify created-at filter label & custom before/after date labels
    expect(enCommon.created_date).toBe("Created date");
    expect(zhCnCommon.created_date).toBe("创建日期");
    expect(i18n.t("reporting.filters.before_date", { lng: "en", date: "Jan 15, 2026" })).toBe("Before Jan 15, 2026");
    expect(i18n.t("reporting.filters.before_date", { lng: "zh-CN", date: "2026年1月15日" })).toBe("早于 2026年1月15日");
  });

  it("provides aligned en and zh-CN localized error messages for cycle creation, update, and transfer modals", () => {
    expect(enCycle.cycle_create_update.toasts.create_error).toBe("Error in creating cycle. Please try again.");
    expect(zhCnCycle.cycle_create_update.toasts.create_error).toBe("创建周期时出错。请重试。");

    expect(enProject.project_cycles.action.update.failed.description).toBe(
      "Error updating the cycle. Please try again."
    );
    expect(zhCnProject.project_cycles.action.update.failed.description).toBe("更新周期时出错。请重试。");

    expect(enProject.project_cycles.action.update.error.already_exists).toBe(
      "You already have a cycle on the given dates, if you want to create a draft cycle, you can do that by removing both the dates."
    );
    expect(zhCnProject.project_cycles.action.update.error.already_exists).toBe(
      "在给定日期范围内已存在周期，如果您想创建草稿周期，可以通过移除两个日期来实现。"
    );

    expect(enCycle.cycle_transfer.toasts.fetch_error).toBe("Unable to fetch cycle details.");
    expect(zhCnCycle.cycle_transfer.toasts.fetch_error).toBe("无法获取周期详情。");

    // Ensure modal catch blocks do not leak raw backend err.detail / error.error over localized messages
    const currentDir = dirname(fileURLToPath(import.meta.url));
    const cycleModalSource = readFileSync(
      resolve(currentDir, "../../../../apps/web/components/cycles/modal.tsx"),
      "utf8"
    );
    const transferModalSource = readFileSync(
      resolve(currentDir, "../../../../apps/web/components/cycles/transfer-issues-modal.tsx"),
      "utf8"
    );

    expect(cycleModalSource).not.toMatch(/err\??\.detail/);
    expect(transferModalSource).not.toMatch(/error\??\.error/);
  });

  it("localizes analytics month-week labels and enforces locale-aware applied date chips and chart memoization", async () => {
    const i18n = await createIcuReportingI18n("en");
    expect(i18n.t("reporting.analytics.month_week", { month: "Mar", week: 3 })).toBe("Mar, Week 3");

    await i18n.changeLanguage("zh-CN");
    expect(i18n.t("reporting.analytics.month_week", { month: "3月", week: 3 })).toBe("3月，第 3 周");

    const currentDir = dirname(fileURLToPath(import.meta.url));
    const commonAppliedDateSource = readFileSync(
      resolve(currentDir, "../../../../apps/web/components/common/applied-filters/date.tsx"),
      "utf8"
    );
    const projectAppliedDateSource = readFileSync(
      resolve(currentDir, "../../../../apps/web/components/project/applied-filters/date.tsx"),
      "utf8"
    );
    const priorityChartSource = readFileSync(
      resolve(currentDir, "../../../../apps/web/components/analytics/work-items/priority-chart.tsx"),
      "utf8"
    );

    expect(commonAppliedDateSource).not.toContain("dateDetails.name");
    expect(projectAppliedDateSource).not.toContain("dateDetails.name");
    expect(projectAppliedDateSource).toContain("useTranslation");
    expect(priorityChartSource).toContain("currentLocale");
    expect(priorityChartSource).toMatch(/parseChartData\([^)]*,\s*t\)/);
  });
});
