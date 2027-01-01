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
    expect(blockingRemoved).toContain("{target}");
    expect(blockingRemoved).toContain("阻塞");
    expect(blockedByRemoved).toContain("{issue}");
    expect(blockedByRemoved).toContain("{target}");
    expect(blockedByRemoved).toContain("被");
    expect(duplicateAdded).toContain("重复项");
    expect(relatesToAdded).toContain("关联");
    expect(fallbackAdded).toContain("{target}");
    expect(fallbackRemoved).toContain("{target}");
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
});
