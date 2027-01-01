/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { NAMESPACES } from "../constants/namespaces";
import { i18nInstance, setLanguage } from "./index";

const LOCALES_DIR = path.resolve(__dirname, "../locales");
const REPO_ROOT = path.resolve(__dirname, "../../../..");
const DISPLAY_FORMAT_HELPER_PATH = path.join(REPO_ROOT, "apps/web/helpers/display-format-i18n.helper.ts");

type TTranslateFn = (key: string, params?: Record<string, string | number>) => string;

type TDisplayFormatHelperModule = {
  formatWorkItemCopyName: (name: string, t: TTranslateFn) => string;
  formatLocalizedReactionUsers: (users: readonly string[], t: TTranslateFn) => string;
  formatDocumentReadTime: (readTimeInSeconds: number, t: TTranslateFn) => string;
  formatTimeEstimateValue: (rawValue: string | number | null | undefined, t?: TTranslateFn) => string;
  formatEstimateDisplayValue: (estimateType: string | undefined, rawValue: string, t?: TTranslateFn) => string;
};

async function loadDisplayFormatHelper(): Promise<TDisplayFormatHelperModule> {
  return (await import(pathToFileURL(DISPLAY_FORMAT_HELPER_PATH).href)) as TDisplayFormatHelperModule;
}

function createStrictTranslator(): TTranslateFn {
  return (key: string, params?: Record<string, string | number>) => {
    expect(typeof key, `translator received non-string key: ${String(key)}`).toBe("string");
    return params ? i18nInstance.t(key, params) : i18nInstance.t(key);
  };
}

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

describe("Batch S: display format localization regression", () => {
  const enDisplayFormat = flattenObject(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "en/display-format.json"), "utf-8")) as Record<string, unknown>
  );
  const zhDisplayFormat = flattenObject(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "zh-CN/display-format.json"), "utf-8")) as Record<string, unknown>
  );

  it("registers the dedicated display-format namespace with strict en and zh-CN key parity", () => {
    expect(NAMESPACES).toContain("display-format");

    const enKeys = Object.keys(enDisplayFormat).toSorted();
    const zhKeys = Object.keys(zhDisplayFormat).toSorted();
    expect(zhKeys).toEqual(enKeys);
    expect(enKeys).toEqual([
      "display_format.reaction_users.multiple",
      "display_format.reaction_users.overflow",
      "display_format.reaction_users.separator",
      "display_format.reaction_users.two",
      "display_format.read_time.minutes",
      "display_format.read_time.seconds",
      "display_format.work_item_copy_name",
    ]);

    for (const key of zhKeys) {
      expect(zhDisplayFormat[key].trim().length, `zh-CN value empty for ${key}`).toBeGreaterThan(0);
    }
  });

  it("localizes duplicated work item default titles while preserving original names verbatim", async () => {
    const { formatWorkItemCopyName } = await loadDisplayFormatHelper();
    const t = createStrictTranslator();

    const specialNames = [
      "修复登录态刷新问题",
      "Fix OAuth copy flow",
      "Release checklist (copy)",
      "Keep {name} & %s <raw> [v1.2]",
      "",
    ];

    await setLanguage("en");
    for (const name of specialNames) {
      expect(formatWorkItemCopyName(name, t)).toBe(`${name} (copy)`);
    }

    await setLanguage("zh-CN");
    for (const name of specialNames) {
      expect(formatWorkItemCopyName(name, t)).toBe(`${name}（副本）`);
    }

    await setLanguage("en");
    expect(formatWorkItemCopyName("Release checklist (copy)", t)).toBe("Release checklist (copy) (copy)");
  });

  it("localizes reaction user lists for 0, 1, 2, 3, 4, and 5+ members without mutating names or order", async () => {
    const { formatLocalizedReactionUsers } = await loadDisplayFormatHelper();
    const t = createStrictTranslator();

    const users = ["Alice and Co", "李四", "Bob, Jr.", "赵六", "钱七", "孙八"];
    const snapshot = [...users];

    await setLanguage("en");
    expect(formatLocalizedReactionUsers([], t)).toBe("");
    expect(formatLocalizedReactionUsers(users.slice(0, 1), t)).toBe("Alice and Co");
    expect(formatLocalizedReactionUsers(users.slice(0, 2), t)).toBe("Alice and Co and 李四");
    expect(formatLocalizedReactionUsers(users.slice(0, 3), t)).toBe("Alice and Co, 李四, and Bob, Jr.");
    expect(formatLocalizedReactionUsers(users.slice(0, 4), t)).toBe("Alice and Co, 李四, Bob, Jr., and 赵六");
    expect(formatLocalizedReactionUsers(users.slice(0, 5), t)).toBe("Alice and Co, 李四, Bob, Jr., and +2 more");
    expect(formatLocalizedReactionUsers(users, t)).toBe("Alice and Co, 李四, Bob, Jr., and +3 more");

    await setLanguage("zh-CN");
    expect(formatLocalizedReactionUsers([], t)).toBe("");
    expect(formatLocalizedReactionUsers(users.slice(0, 1), t)).toBe("Alice and Co");
    expect(formatLocalizedReactionUsers(users.slice(0, 2), t)).toBe("Alice and Co和李四");
    expect(formatLocalizedReactionUsers(users.slice(0, 3), t)).toBe("Alice and Co、李四和Bob, Jr.");
    expect(formatLocalizedReactionUsers(users.slice(0, 4), t)).toBe("Alice and Co、李四、Bob, Jr.和赵六");
    expect(formatLocalizedReactionUsers(users.slice(0, 5), t)).toBe("Alice and Co、李四、Bob, Jr.以及其他 2 人");
    expect(formatLocalizedReactionUsers(users, t)).toBe("Alice and Co、李四、Bob, Jr.以及其他 3 人");

    expect(users).toEqual(snapshot);
  });

  it("localizes document read time in seconds and minutes while preserving calculation boundaries", async () => {
    const { formatDocumentReadTime } = await loadDisplayFormatHelper();
    const t = createStrictTranslator();

    await setLanguage("en");
    expect(formatDocumentReadTime(0, t)).toBe("0s");
    expect(formatDocumentReadTime(30, t)).toBe("30s");
    expect(formatDocumentReadTime(59, t)).toBe("59s");
    expect(formatDocumentReadTime(60, t)).toBe("1m");
    expect(formatDocumentReadTime(61, t)).toBe("2m");
    expect(formatDocumentReadTime(180, t)).toBe("3m");

    await setLanguage("zh-CN");
    expect(formatDocumentReadTime(0, t)).toBe("0 秒");
    expect(formatDocumentReadTime(30, t)).toBe("30 秒");
    expect(formatDocumentReadTime(59, t)).toBe("59 秒");
    expect(formatDocumentReadTime(60, t)).toBe("1 分钟");
    expect(formatDocumentReadTime(61, t)).toBe("2 分钟");
    expect(formatDocumentReadTime(180, t)).toBe("3 分钟");
  });

  it("localizes time estimate display values while preserving zero semantics and non-time custom values", async () => {
    const { formatTimeEstimateValue, formatEstimateDisplayValue } = await loadDisplayFormatHelper();
    const t = createStrictTranslator();

    await setLanguage("en");
    expect(formatTimeEstimateValue(0, t)).toBe("");
    expect(formatTimeEstimateValue("0", t)).toBe("");
    expect(formatTimeEstimateValue("", t)).toBe("");
    expect(formatTimeEstimateValue(undefined, t)).toBe("");
    expect(formatTimeEstimateValue("invalid", t)).toBe("");
    expect(formatTimeEstimateValue(-30, t)).toBe("");
    expect(formatTimeEstimateValue(30, t)).toBe("30m");
    expect(formatTimeEstimateValue("60", t)).toBe("1h");
    expect(formatTimeEstimateValue("90", t)).toBe("1h 30m");
    expect(formatEstimateDisplayValue("time", "150", t)).toBe("2h 30m");
    expect(formatEstimateDisplayValue("points", "5", t)).toBe("5");
    expect(formatEstimateDisplayValue("categories", "XL (custom)", t)).toBe("XL (custom)");

    await setLanguage("zh-CN");
    expect(formatTimeEstimateValue(0, t)).toBe("");
    expect(formatTimeEstimateValue("0", t)).toBe("");
    expect(formatTimeEstimateValue("", t)).toBe("");
    expect(formatTimeEstimateValue(null, t)).toBe("");
    expect(formatTimeEstimateValue(30, t)).toBe("30 分钟");
    expect(formatTimeEstimateValue("60", t)).toBe("1 小时");
    expect(formatTimeEstimateValue("90", t)).toBe("1 小时 30 分钟");
    expect(formatEstimateDisplayValue("time", "150", t)).toBe("2 小时 30 分钟");
    expect(formatEstimateDisplayValue("points", "5", t)).toBe("5");
    expect(formatEstimateDisplayValue("categories", "XL (custom)", t)).toBe("XL (custom)");
    expect(formatEstimateDisplayValue("categories", "自定义 2h", t)).toBe("自定义 2h");

    // Fallback when translator is omitted
    expect(formatTimeEstimateValue(90)).toBe("1h 30m");
    expect(formatTimeEstimateValue(60)).toBe("1h");
    expect(formatTimeEstimateValue(15)).toBe("15m");
    expect(formatTimeEstimateValue(0)).toBe("");
  });

  it("wires all Batch S consumer files to the shared localized helpers", () => {
    const copyTitleFiles = [
      "apps/web/components/issues/issue-layouts/quick-action-dropdowns/all-issue.tsx",
      "apps/web/components/issues/issue-layouts/quick-action-dropdowns/cycle-issue.tsx",
      "apps/web/components/issues/issue-layouts/quick-action-dropdowns/issue-detail.tsx",
      "apps/web/components/issues/issue-layouts/quick-action-dropdowns/module-issue.tsx",
      "apps/web/components/issues/issue-layouts/quick-action-dropdowns/project-issue.tsx",
      "apps/web/components/issues/workspace-draft/draft-issue-block.tsx",
    ];
    for (const relPath of copyTitleFiles) {
      const content = fs.readFileSync(path.join(REPO_ROOT, relPath), "utf-8");
      expect(content, `${relPath} should use formatWorkItemCopyName`).toContain("formatWorkItemCopyName(");
      expect(content, `${relPath} should not hardcode (copy)`).not.toContain("(copy)");
    }

    const reactionHelperContent = fs.readFileSync(
      path.join(REPO_ROOT, "apps/web/components/issues/issue-detail/issue-activity/helper.tsx"),
      "utf-8"
    );
    expect(reactionHelperContent).toContain("formatLocalizedReactionUsers(reactionUsers, t)");
    expect(reactionHelperContent).not.toContain("formatTextList");

    const docInfoContent = fs.readFileSync(
      path.join(REPO_ROOT, "apps/web/components/pages/navigation-pane/tab-panels/info/document-info.tsx"),
      "utf-8"
    );
    expect(docInfoContent).toContain("formatDocumentReadTime(readTimeInSeconds, t)");
    expect(docInfoContent).not.toContain("`${readTimeInSeconds}s`");

    const estimateConsumerFiles = [
      "apps/web/components/dropdowns/estimate/estimate-select.tsx",
      "apps/web/components/estimates/estimate-list-item.tsx",
      "apps/web/components/estimates/points/preview.tsx",
      "apps/web/components/power-k/ui/pages/context-based/work-item/estimates-menu.tsx",
      "apps/web/components/readonly/estimate.tsx",
      "apps/web/components/workspace-notifications/sidebar/notification-card/content.tsx",
    ];
    for (const relPath of estimateConsumerFiles) {
      const content = fs.readFileSync(path.join(REPO_ROOT, relPath), "utf-8");
      expect(content, `${relPath} should not call convertMinutesToHoursMinutesString`).not.toContain(
        "convertMinutesToHoursMinutesString"
      );
    }
  });
});
