/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { i18nInstance, initPromise, setLanguage } from "./index";

const LOCALES_DIR = path.resolve(__dirname, "../locales");
const ICU_LEAK_PATTERN = /\{[^}]*,\s*(?:plural|select|selectordinal)\b/;
const UNREPLACED_PLACEHOLDER_PATTERN = /\{[a-zA-Z_][a-zA-Z0-9_]*\}/;

function flattenObject(obj: Record<string, unknown>, prefix = ""): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      Object.assign(result, flattenObject(value as Record<string, unknown>, fullKey));
    } else if (typeof value === "string") {
      result[fullKey] = value;
    }
  }
  return result;
}

function loadWorkItemActivityFlat(locale: "en" | "zh-CN"): Record<string, string> {
  const filePath = path.join(LOCALES_DIR, locale, "work-item-activity.json");
  const raw = JSON.parse(fs.readFileSync(filePath, "utf-8")) as Record<string, unknown>;
  return flattenObject(raw);
}

function extractTemplateVars(template: string): string[] {
  const vars = new Set<string>();
  let depth = 0;
  for (let i = 0; i < template.length; i++) {
    if (template[i] === "{") {
      if (depth === 0) {
        let j = i + 1;
        while (j < template.length && /[a-zA-Z0-9_\s]/.test(template[j])) {
          j++;
        }
        const name = template.slice(i + 1, j).trim();
        if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name)) {
          vars.add(name);
        }
      }
      depth++;
    } else if (template[i] === "}" && depth > 0) {
      depth--;
    }
  }
  return [...vars];
}

function buildSampleParams(vars: string[], countValue = 1): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  for (const name of vars) {
    params[name] = name === "count" ? countValue : `sample_${name}`;
  }
  return params;
}

describe("Batch E work-item-activity i18n regression", () => {
  const enFlat = loadWorkItemActivityFlat("en");
  const zhFlat = loadWorkItemActivityFlat("zh-CN");

  beforeAll(async () => {
    await initPromise;
  });

  afterAll(async () => {
    await setLanguage("en");
  });

  it("maintains 100% key parity between en and zh-CN in work-item-activity namespace", () => {
    const enKeys = Object.keys(enFlat).toSorted();
    const zhKeys = Object.keys(zhFlat).toSorted();
    expect(enKeys.length).toBeGreaterThan(0);
    expect(zhKeys).toEqual(enKeys);

    for (const key of enKeys) {
      expect(enFlat[key], `en empty value for ${key}`).toBeTruthy();
      expect(zhFlat[key], `zh-CN empty value for ${key}`).toBeTruthy();
    }
  });

  it("preserves unambiguous relation direction wording across blocking, blocked_by, duplicate, relates_to, and fallback", async () => {
    await setLanguage("zh-CN");

    const blockingAdded = i18nInstance.t("work_item_activity.issue_activity.relation.blocking_added");
    const blockedByAdded = i18nInstance.t("work_item_activity.issue_activity.relation.blocked_by_added");
    const blockingRemoved = i18nInstance.t("work_item_activity.issue_activity.relation.blocking_removed");
    const blockedByRemoved = i18nInstance.t("work_item_activity.issue_activity.relation.blocked_by_removed");
    const duplicateAdded = i18nInstance.t("work_item_activity.issue_activity.relation.duplicate_added");
    const relatesToAdded = i18nInstance.t("work_item_activity.issue_activity.relation.relates_to_added");
    const fallbackAdded = i18nInstance.t("work_item_activity.issue_activity.relation.fallback_added");
    const fallbackRemoved = i18nInstance.t("work_item_activity.issue_activity.relation.fallback_removed");

    expect(blockingAdded).not.toBe(blockedByAdded);
    expect(blockingAdded).toContain("{issue}");
    expect(blockingAdded).toContain("{target}");
    expect(blockingAdded).toContain("正在阻塞");
    expect(blockedByAdded).toContain("{issue}");
    expect(blockedByAdded).toContain("{target}");
    expect(blockedByAdded).toContain("被");
    expect(blockedByAdded).toContain("阻塞");
    expect(blockingRemoved).toContain("{issue}");
    expect(blockingRemoved).toContain("{target}");
    expect(blockingRemoved).toContain("解除");
    expect(blockingRemoved).toContain("阻塞关系");
    expect(blockingRemoved).not.toContain("被阻塞的工作项");
    expect(blockedByRemoved).toContain("{issue}");
    expect(blockedByRemoved).toContain("{target}");
    expect(blockedByRemoved).toContain("解除");
    expect(blockedByRemoved).toContain("被");
    expect(blockedByRemoved).toContain("阻塞的关系");
    expect(
      i18nInstance.t("work_item_activity.issue_activity.relation.blocking_removed", {
        issue: "PROJ-1",
        target: "PROJ-2",
      })
    ).toBe("解除了 PROJ-1 对 PROJ-2 的阻塞关系。");
    expect(
      i18nInstance.t("work_item_activity.issue_activity.relation.blocked_by_removed", {
        issue: "PROJ-1",
        target: "PROJ-2",
      })
    ).toBe("解除了 PROJ-1 被 PROJ-2 阻塞的关系。");
    expect(duplicateAdded).toContain("重复项");
    expect(relatesToAdded).toContain("关联");
    expect(fallbackAdded).toContain("{target}");
    expect(fallbackRemoved).toContain("{target}");

    await setLanguage("en");
    const enBlockingRemoved = i18nInstance.t("work_item_activity.issue_activity.relation.blocking_removed", {
      issue: "PROJ-1",
      target: "PROJ-2",
    });
    const enBlockedByRemoved = i18nInstance.t("work_item_activity.issue_activity.relation.blocked_by_removed", {
      issue: "PROJ-1",
      target: "PROJ-2",
    });
    expect(enBlockingRemoved).toBe("unmarked PROJ-1 as blocking PROJ-2.");
    expect(enBlockedByRemoved).toBe("unmarked PROJ-1 as blocked by PROJ-2.");
    expect(enBlockingRemoved).not.toBe(enBlockedByRemoved);
  });

  it("localizes Intake status, project activity verbs, and fallback templates in zh-CN", async () => {
    await setLanguage("zh-CN");

    expect(i18nInstance.t("work_item_activity.intake.activity.declined")).toContain("Intake");
    expect(i18nInstance.t("work_item_activity.intake.activity.snoozed")).toContain("延后");
    expect(i18nInstance.t("work_item_activity.intake.activity.accepted")).toContain("接受");
    expect(i18nInstance.t("work_item_activity.intake.activity.marked_duplicate")).toContain("重复工作项");
    expect(i18nInstance.t("work_item_activity.intake.activity.updated_status")).toContain("更新");

    const verb = i18nInstance.t("work_item_activity.project_activity.verbs.default");
    const field = i18nInstance.t("work_item_activity.common.unknown_field");
    const fallbackTemplate = i18nInstance.t("work_item_activity.project_activity.fallback_action");
    expect(verb).toBe("更新");
    expect(field).toBe("字段");
    expect(fallbackTemplate).toBe("{verb}了{field}");
  });

  it("provides localized fallbacks for missing or deleted entities", async () => {
    await setLanguage("zh-CN");

    const fallbackKeys = [
      "work_item_activity.common.unknown_cycle",
      "work_item_activity.common.unknown_module",
      "work_item_activity.common.untitled_label",
      "work_item_activity.common.untitled_page",
      "work_item_activity.common.a_work_item",
      "work_item_activity.common.this_work_item",
      "work_item_activity.priority.none",
      "issue.activity.deleted_work_item",
    ] as const;

    for (const key of fallbackKeys) {
      const rendered = i18nInstance.t(key);
      expect(rendered).not.toBe(key);
      expect(rendered).toMatch(/[\u4e00-\u9fff]/);
    }
  });

  it("defines valid ICU plural templates in en and zh-CN", async () => {
    await setLanguage("en");
    const enCount = i18nInstance.t("work_item_activity.header.project_work_item_count");
    const enSub = i18nInstance.t("work_item_activity.spreadsheet.sub_work_items_count");
    const enLabels = i18nInstance.t("work_item_activity.label.count");

    expect(enCount).toContain("{count, plural,");
    expect(enCount).toContain("one {");
    expect(enCount).toContain("other {");
    expect(enSub).toContain("{count, plural,");
    expect(enLabels).toContain("{count, plural,");

    await setLanguage("zh-CN");
    const zhCount = i18nInstance.t("work_item_activity.header.project_work_item_count");
    const zhSub = i18nInstance.t("work_item_activity.spreadsheet.sub_work_items_count");
    const zhLabels = i18nInstance.t("work_item_activity.label.count");

    expect(zhCount).toContain("{count, plural,");
    expect(zhCount).toContain("工作项");
    expect(zhSub).toContain("{count, plural,");
    expect(zhSub).toContain("子工作项");
    expect(zhLabels).toContain("{count, plural,");
    expect(zhLabels).toContain("标签");
  });

  it("switches dynamically between en and zh-CN at runtime for date ranges, errors, and status labels", async () => {
    await setLanguage("en");
    expect(i18nInstance.t("work_item_activity.date_range.from")).toBe("From {date}");
    expect(i18nInstance.t("work_item_activity.date_range.till")).toBe("Till {date}");
    expect(i18nInstance.t("work_item_activity.date_range.between")).toBe("{startDate} to {endDate}");
    expect(i18nInstance.t("work_item_activity.intake.fetch_error")).toContain("Intake");
    expect(i18nInstance.t("work_item_activity.common.saving_ellipsis")).toBe("Saving...");

    await setLanguage("zh-CN");
    expect(i18nInstance.t("work_item_activity.date_range.from")).toBe("自 {date} 起");
    expect(i18nInstance.t("work_item_activity.date_range.till")).toBe("截至 {date}");
    expect(i18nInstance.t("work_item_activity.date_range.between")).toBe("{startDate} 至 {endDate}");
    expect(i18nInstance.t("work_item_activity.intake.fetch_error")).toContain("获取 Intake 工作项失败");
    expect(i18nInstance.t("work_item_activity.common.saving_ellipsis")).toBe("正在保存……");

    await setLanguage("en");
    expect(i18nInstance.t("work_item_activity.common.saving_ellipsis")).toBe("Saving...");
  });

  it("renders IssueDetailRoot update/delete toast messages via i18next-icu without leaking raw ICU syntax in zh-CN and en", async () => {
    await setLanguage("zh-CN");
    const zhLabel = i18nInstance.t("issue.label", { count: 1 });
    const zhUpdateFailed = i18nInstance.t("entity.update.failed", { entity: zhLabel });
    const zhDeleteSuccess = i18nInstance.t("entity.delete.success", { entity: zhLabel });
    const zhDeleteFailed = i18nInstance.t("entity.delete.failed", { entity: zhLabel });

    expect(zhLabel).toBe("工作项");
    expect(zhUpdateFailed).toBe("工作项更新失败");
    expect(zhDeleteSuccess).toBe("工作项删除成功");
    expect(zhDeleteFailed).toBe("工作项删除失败");

    for (const rendered of [zhLabel, zhUpdateFailed, zhDeleteSuccess, zhDeleteFailed]) {
      expect(rendered).not.toMatch(ICU_LEAK_PATTERN);
      expect(rendered).not.toMatch(UNREPLACED_PLACEHOLDER_PATTERN);
    }

    await setLanguage("en");
    const enLabelSingle = i18nInstance.t("issue.label", { count: 1 });
    const enLabelPlural = i18nInstance.t("issue.label", { count: 2 });
    const enUpdateFailed = i18nInstance.t("entity.update.failed", { entity: enLabelSingle });
    const enDeleteSuccess = i18nInstance.t("entity.delete.success", { entity: enLabelSingle });
    const enDeleteFailed = i18nInstance.t("entity.delete.failed", { entity: enLabelSingle });

    expect(enLabelSingle).toBe("Work item");
    expect(enLabelPlural).toBe("Work items");
    expect(enUpdateFailed).toBe("Work item update failed");
    expect(enDeleteSuccess).toBe("Work item deleted successfully");
    expect(enDeleteFailed).toBe("Work item delete failed");

    for (const rendered of [enLabelSingle, enLabelPlural, enUpdateFailed, enDeleteSuccess, enDeleteFailed]) {
      expect(rendered).not.toMatch(ICU_LEAK_PATTERN);
      expect(rendered).not.toMatch(UNREPLACED_PLACEHOLDER_PATTERN);
    }
  });

  it("renders all work-item-activity ICU plural and interpolated templates via i18next-icu without leaking raw syntax in en and zh-CN", async () => {
    const assertLocaleRendering = async (locale: "en" | "zh-CN") => {
      await setLanguage(locale);

      const pluralCases = [
        { key: "work_item_activity.header.project_work_item_count", count: 1 },
        { key: "work_item_activity.header.project_work_item_count", count: 3 },
        { key: "work_item_activity.spreadsheet.sub_work_items_count", count: 1 },
        { key: "work_item_activity.spreadsheet.sub_work_items_count", count: 5 },
        { key: "work_item_activity.label.count", count: 1 },
        { key: "work_item_activity.label.count", count: 2 },
      ] as const;

      for (const { key, count } of pluralCases) {
        const rendered = i18nInstance.t(key, { count });
        expect(rendered, `${locale}:${key} (count=${count})`).toContain(String(count));
        expect(rendered, `${locale}:${key} (count=${count})`).not.toMatch(ICU_LEAK_PATTERN);
        expect(rendered, `${locale}:${key} (count=${count})`).not.toMatch(UNREPLACED_PLACEHOLDER_PATTERN);
      }

      const flat = locale === "en" ? enFlat : zhFlat;
      for (const [key, rawTemplate] of Object.entries(flat)) {
        const vars = extractTemplateVars(rawTemplate);
        const countsToCheck = vars.includes("count") ? [1, 3] : [1];
        for (const countValue of countsToCheck) {
          const rendered =
            vars.length > 0 ? i18nInstance.t(key, buildSampleParams(vars, countValue)) : i18nInstance.t(key);
          expect(rendered, `${locale}:${key}`).not.toBe(key);
          expect(rendered, `${locale}:${key}`).not.toMatch(ICU_LEAK_PATTERN);
          expect(rendered, `${locale}:${key}`).not.toMatch(UNREPLACED_PLACEHOLDER_PATTERN);
        }
      }
    };

    await assertLocaleRendering("en");
    await assertLocaleRendering("zh-CN");
  });

  it("localizes calendar months, weekdays, layouts, cross-month/cross-year headers, and aria labels in zh-CN and en", async () => {
    await setLanguage("zh-CN");
    expect(i18nInstance.t("work_item_activity.calendar.months.long.1")).toBe("1月");
    expect(i18nInstance.t("work_item_activity.calendar.months.short.12")).toBe("12月");
    expect(i18nInstance.t("work_item_activity.calendar.days.short.0")).toBe("周日");
    expect(i18nInstance.t("work_item_activity.calendar.days.short.1")).toBe("周一");
    expect(i18nInstance.t("work_item_activity.calendar.layouts.month")).toBe("月视图");
    expect(i18nInstance.t("work_item_activity.calendar.layouts.week")).toBe("周视图");
    expect(
      i18nInstance.t("work_item_activity.calendar.formats.month_year", {
        month: i18nInstance.t("work_item_activity.calendar.months.long.3"),
        year: 2026,
      })
    ).toBe("2026年3月");
    expect(
      i18nInstance.t("work_item_activity.calendar.formats.week_range_same_year", {
        startMonth: i18nInstance.t("work_item_activity.calendar.months.short.3"),
        endMonth: i18nInstance.t("work_item_activity.calendar.months.short.4"),
        year: 2026,
      })
    ).toBe("2026年3月 - 4月");
    expect(
      i18nInstance.t("work_item_activity.calendar.formats.week_range_cross_year", {
        startMonth: i18nInstance.t("work_item_activity.calendar.months.short.12"),
        startYear: 2025,
        endMonth: i18nInstance.t("work_item_activity.calendar.months.short.1"),
        endYear: 2026,
      })
    ).toBe("2025年12月 - 2026年1月");
    expect(i18nInstance.t("work_item_activity.calendar.formats.prev_year_aria", { year: 2025 })).toBe("上一年 2025年");
    expect(i18nInstance.t("work_item_activity.calendar.formats.next_year_aria", { year: 2027 })).toBe("下一年 2027年");
    const zhFullDate = i18nInstance.t("work_item_activity.calendar.formats.full_date", {
      day: 15,
      month: i18nInstance.t("work_item_activity.calendar.months.long.3"),
      year: 2026,
    });
    expect(zhFullDate).toBe("2026年3月15日");
    expect(i18nInstance.t("work_item_activity.calendar.formats.select_date_aria", { date: zhFullDate })).toBe(
      "选择 2026年3月15日"
    );

    await setLanguage("en");
    expect(i18nInstance.t("work_item_activity.calendar.months.long.1")).toBe("January");
    expect(i18nInstance.t("work_item_activity.calendar.months.short.12")).toBe("Dec");
    expect(i18nInstance.t("work_item_activity.calendar.days.short.0")).toBe("Sun");
    expect(i18nInstance.t("work_item_activity.calendar.days.short.1")).toBe("Mon");
    expect(i18nInstance.t("work_item_activity.calendar.layouts.month")).toBe("Month layout");
    expect(i18nInstance.t("work_item_activity.calendar.layouts.week")).toBe("Week layout");
    expect(
      i18nInstance.t("work_item_activity.calendar.formats.month_year", {
        month: i18nInstance.t("work_item_activity.calendar.months.long.3"),
        year: 2026,
      })
    ).toBe("March 2026");
    expect(
      i18nInstance.t("work_item_activity.calendar.formats.week_range_same_year", {
        startMonth: i18nInstance.t("work_item_activity.calendar.months.short.3"),
        endMonth: i18nInstance.t("work_item_activity.calendar.months.short.4"),
        year: 2026,
      })
    ).toBe("Mar - Apr 2026");
    expect(
      i18nInstance.t("work_item_activity.calendar.formats.week_range_cross_year", {
        startMonth: i18nInstance.t("work_item_activity.calendar.months.short.12"),
        startYear: 2025,
        endMonth: i18nInstance.t("work_item_activity.calendar.months.short.1"),
        endYear: 2026,
      })
    ).toBe("Dec 2025 - Jan 2026");
    const enFullDate = i18nInstance.t("work_item_activity.calendar.formats.full_date", {
      day: 15,
      month: i18nInstance.t("work_item_activity.calendar.months.long.3"),
      year: 2026,
    });
    expect(enFullDate).toBe("15 March, 2026");
    expect(i18nInstance.t("work_item_activity.calendar.formats.select_date_aria", { date: enFullDate })).toBe(
      "Select 15 March, 2026"
    );
    expect(i18nInstance.t("work_item_activity.calendar.formats.prev_year_aria", { year: 2025 })).toBe(
      "Previous year 2025"
    );
    expect(i18nInstance.t("work_item_activity.calendar.formats.next_year_aria", { year: 2027 })).toBe("Next year 2027");
  });

  it("localizes system priority, state-group, date filter presets, custom date chips, estimate terms, and API error fallbacks in zh-CN and en", async () => {
    await setLanguage("zh-CN");
    expect(i18nInstance.t("work_item_activity.priority.urgent")).toBe("紧急");
    expect(i18nInstance.t("work_item_activity.priority.none")).toBe("无");
    expect(i18nInstance.t("workspace_projects.state.backlog")).toBe("待办");
    expect(i18nInstance.t("workspace_projects.state.cancelled")).toBe("已取消");
    expect(i18nInstance.t("work_item_activity.filters.date_options.1_weeks_after")).toBe("1 周后");
    expect(i18nInstance.t("work_item_activity.filters.date_options.last_7_days")).toBe("最近 7 天");
    expect(i18nInstance.t("work_item_activity.filters.date_options.last_30_days")).toBe("最近 30 天");
    expect(i18nInstance.t("work_item_activity.filters.date_options.after_date", { date: "2026-01-01" })).toBe(
      "晚于 2026-01-01"
    );
    expect(i18nInstance.t("work_item_activity.filters.date_options.before_date", { date: "2026-01-31" })).toBe(
      "早于 2026-01-31"
    );
    expect(i18nInstance.t("work_item_activity.issue_activity.estimate_set", { value: "5" })).toBe(
      "将估算点数设置为 5。"
    );
    expect(i18nInstance.t("work_item_activity.project_activity.estimate_set", { value: "5" })).toBe(
      "将估算点数设置为 5"
    );
    expect(i18nInstance.t("work_item_activity.notification.fields.estimate_point")).toBe("估算点数");
    expect(i18nInstance.t("work_item_activity.notification.fields.estimate_time")).toBe("估算工时");
    expect(i18nInstance.t("work_item_activity.errors.invalid_url")).toBe("链接地址格式无效。");
    expect(i18nInstance.t("work_item_activity.errors.duplicate_url")).toBe("此工作项中已存在该链接。");
    expect(i18nInstance.t("work_item_activity.errors.permission_denied")).toBe("您没有权限执行此操作。");

    await setLanguage("en");
    expect(i18nInstance.t("work_item_activity.priority.urgent")).toBe("Urgent");
    expect(i18nInstance.t("work_item_activity.priority.none")).toBe("None");
    expect(i18nInstance.t("workspace_projects.state.backlog")).toBe("Backlog");
    expect(i18nInstance.t("workspace_projects.state.cancelled")).toBe("Cancelled");
    expect(i18nInstance.t("work_item_activity.filters.date_options.1_weeks_after")).toBe("1 week from now");
    expect(i18nInstance.t("work_item_activity.filters.date_options.last_7_days")).toBe("Last 7 days");
    expect(i18nInstance.t("work_item_activity.filters.date_options.last_30_days")).toBe("Last 30 days");
    expect(i18nInstance.t("work_item_activity.filters.date_options.after_date", { date: "2026-01-01" })).toBe(
      "After 2026-01-01"
    );
    expect(i18nInstance.t("work_item_activity.filters.date_options.before_date", { date: "2026-01-31" })).toBe(
      "Before 2026-01-31"
    );
    expect(i18nInstance.t("work_item_activity.issue_activity.estimate_set", { value: "5" })).toBe(
      "set the estimate point to 5."
    );
    expect(i18nInstance.t("work_item_activity.project_activity.estimate_set", { value: "5" })).toBe(
      "set the estimate point to 5"
    );
    expect(i18nInstance.t("work_item_activity.notification.fields.estimate_point")).toBe("estimate point");
    expect(i18nInstance.t("work_item_activity.notification.fields.estimate_time")).toBe("estimate time");
    expect(i18nInstance.t("work_item_activity.errors.invalid_url")).toBe("Invalid URL format.");
    expect(i18nInstance.t("work_item_activity.errors.duplicate_url")).toBe(
      "This URL already exists for this work item."
    );
    expect(i18nInstance.t("work_item_activity.errors.permission_denied")).toBe(
      "You do not have permission to perform this action."
    );
  });
});
