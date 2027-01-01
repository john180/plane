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
const GROUP_DRAG_OVERLAY_HELPER_PATH = path.join(
  REPO_ROOT,
  "apps/web/components/issues/issue-layouts/group-drag-overlay.helpers.ts"
);
const SINGLE_PROGRESS_HELPER_PATH = path.join(
  REPO_ROOT,
  "apps/web/components/core/sidebar/single-progress-stats.helpers.ts"
);
const SPACE_MENTION_HELPER_PATH = path.join(REPO_ROOT, "apps/space/components/editor/embeds/mentions/user.helpers.ts");
const COMMENT_DISPLAY_HELPER_PATH = path.join(REPO_ROOT, "apps/web/components/comments/card/display.helpers.ts");
const WORKSPACE_ROLE_HELPER_PATH = path.join(
  REPO_ROOT,
  "apps/web/components/workspace/sidebar/dropdown-item.helpers.ts"
);

const ISSUE_ORDER_BY_KEYS = [
  "sort_order",
  "-created_at",
  "-updated_at",
  "start_date",
  "target_date",
  "-priority",
] as const;

type TTranslateFn = (key: string, params?: Record<string, unknown>) => string;

type TOrderedBySentenceParts = {
  prefix: string;
  label: string;
  suffix: string;
};

type TGroupDragOverlayHelperModule = {
  getOrderByTranslationKey: (orderBy: string | undefined) => string | undefined;
  getGroupDragOverlayOrderedByParts: (orderBy: string | undefined, t: TTranslateFn) => TOrderedBySentenceParts | null;
  getGroupDragOverlayMoveMessage: (isEpic: boolean, t: TTranslateFn) => string;
};

type TSingleProgressHelperModule = {
  computeProgressPercentage: (completed: number, total: number) => number;
};

type TSpaceMentionHelperModule = {
  formatEditorUserMentionLabel: (
    displayName: string | null | undefined,
    hasUserDetails: boolean,
    t: TTranslateFn
  ) => string;
};

type TCommentDisplayHelperModule = {
  getCommentActionLabel: (t: TTranslateFn) => string;
  formatCommentTimestampTooltip: (
    createdAt: string | Date | undefined | null,
    t: TTranslateFn,
    locale?: string
  ) => string;
  formatCommentTimestampLabel: (
    createdAt: string | number | Date | null,
    editedAt: string | Date | null | undefined,
    t: TTranslateFn,
    locale?: string
  ) => string;
};

type TWorkspaceRoleHelperModule = {
  getWorkspaceSidebarRoleLabel: (role: number | null | undefined, t: TTranslateFn) => string;
};

async function loadGroupDragOverlayHelper(): Promise<TGroupDragOverlayHelperModule> {
  return (await import(pathToFileURL(GROUP_DRAG_OVERLAY_HELPER_PATH).href)) as TGroupDragOverlayHelperModule;
}

async function loadSingleProgressHelper(): Promise<TSingleProgressHelperModule> {
  return (await import(pathToFileURL(SINGLE_PROGRESS_HELPER_PATH).href)) as TSingleProgressHelperModule;
}

async function loadSpaceMentionHelper(): Promise<TSpaceMentionHelperModule> {
  return (await import(pathToFileURL(SPACE_MENTION_HELPER_PATH).href)) as TSpaceMentionHelperModule;
}

async function loadCommentDisplayHelper(): Promise<TCommentDisplayHelperModule> {
  return (await import(pathToFileURL(COMMENT_DISPLAY_HELPER_PATH).href)) as TCommentDisplayHelperModule;
}

async function loadWorkspaceRoleHelper(): Promise<TWorkspaceRoleHelperModule> {
  return (await import(pathToFileURL(WORKSPACE_ROLE_HELPER_PATH).href)) as TWorkspaceRoleHelperModule;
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

function createStrictTranslator(): { t: TTranslateFn; calls: string[] } {
  const calls: string[] = [];
  const t: TTranslateFn = (key: string, params?: Record<string, unknown>) => {
    expect(typeof key, `translator received non-string key: ${String(key)}`).toBe("string");
    expect(key.trim().length, "translator received empty key").toBeGreaterThan(0);
    expect(i18nInstance.exists(key), `translator received unknown or already-translated key: "${key}"`).toBe(true);
    calls.push(key);
    return params ? i18nInstance.t(key, params) : i18nInstance.t(key);
  };
  return { t, calls };
}

describe("Batch R: short words, counts, and drag-overlay interpolation regression", () => {
  const enSharedCopy = flattenObject(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "en/shared-copy.json"), "utf-8")) as Record<string, unknown>
  );
  const zhSharedCopy = flattenObject(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "zh-CN/shared-copy.json"), "utf-8")) as Record<string, unknown>
  );

  it("registers the dedicated shared-copy namespace with strict en and zh-CN key parity", () => {
    expect(NAMESPACES).toContain("shared-copy");

    const enKeys = Object.keys(enSharedCopy).toSorted();
    const zhKeys = Object.keys(zhSharedCopy).toSorted();
    expect(zhKeys).toEqual(enKeys);
    expect(enKeys).toEqual([
      "shared_copy.comment.edited_time_ago",
      "shared_copy.comment.timestamp_tooltip",
      "shared_copy.count.attachments",
      "shared_copy.count.labels",
      "shared_copy.count.links",
      "shared_copy.divider.or",
      "shared_copy.drag_overlay.entity_epic",
      "shared_copy.drag_overlay.entity_work_item",
      "shared_copy.drag_overlay.ordered_by",
      "shared_copy.duration.days",
      "shared_copy.onboarding.step_progress",
      "shared_copy.progress.percentage_of_total",
    ]);

    for (const key of zhKeys) {
      expect(zhSharedCopy[key].trim().length, `zh-CN value empty for ${key}`).toBeGreaterThan(0);
    }
  });

  it("formats divider, onboarding steps, progress percentage, and Gantt duration days across zero/singular/plural and en -> zh-CN -> en", async () => {
    const { computeProgressPercentage } = await loadSingleProgressHelper();
    expect(computeProgressPercentage(0, 0)).toBe(0);
    expect(computeProgressPercentage(1, 0)).toBe(0);
    expect(computeProgressPercentage(5, 0)).toBe(0);
    expect(computeProgressPercentage(-2, 0)).toBe(0);
    expect(computeProgressPercentage(1, -5)).toBe(0);
    expect(computeProgressPercentage(1, Number.NaN)).toBe(0);
    expect(computeProgressPercentage(1, 3)).toBe(33);
    expect(computeProgressPercentage(3, 10)).toBe(30);
    expect(computeProgressPercentage(5, 5)).toBe(100);
    expect(computeProgressPercentage(12, 10)).toBe(120);

    await setLanguage("en");
    expect(i18nInstance.t("shared_copy.divider.or")).toBe("or");
    expect(i18nInstance.t("shared_copy.onboarding.step_progress", { currentStep: 0, totalSteps: 0 })).toBe(
      "0 of 0 steps"
    );
    expect(i18nInstance.t("shared_copy.onboarding.step_progress", { currentStep: 1, totalSteps: 1 })).toBe(
      "1 of 1 step"
    );
    expect(i18nInstance.t("shared_copy.onboarding.step_progress", { currentStep: 2, totalSteps: 4 })).toBe(
      "2 of 4 steps"
    );
    expect(
      i18nInstance.t("shared_copy.progress.percentage_of_total", {
        percentage: computeProgressPercentage(0, 0),
        total: 0,
      })
    ).toBe("0% of 0");
    expect(
      i18nInstance.t("shared_copy.progress.percentage_of_total", {
        percentage: computeProgressPercentage(5, 0),
        total: 0,
      })
    ).toBe("0% of 0");
    expect(
      i18nInstance.t("shared_copy.progress.percentage_of_total", {
        percentage: computeProgressPercentage(3, 10),
        total: 10,
      })
    ).toBe("30% of 10");
    expect(i18nInstance.t("shared_copy.duration.days", { count: 0 })).toBe("0 days");
    expect(i18nInstance.t("shared_copy.duration.days", { count: 1 })).toBe("1 day");
    expect(i18nInstance.t("shared_copy.duration.days", { count: 2 })).toBe("2 days");
    expect(i18nInstance.t("shared_copy.duration.days", { count: 14 })).toBe("14 days");

    await setLanguage("zh-CN");
    expect(i18nInstance.t("shared_copy.divider.or")).toBe("或");
    expect(i18nInstance.t("shared_copy.onboarding.step_progress", { currentStep: 0, totalSteps: 0 })).toBe(
      "第 0 步，共 0 步"
    );
    expect(i18nInstance.t("shared_copy.onboarding.step_progress", { currentStep: 1, totalSteps: 1 })).toBe(
      "第 1 步，共 1 步"
    );
    expect(i18nInstance.t("shared_copy.onboarding.step_progress", { currentStep: 2, totalSteps: 4 })).toBe(
      "第 2 步，共 4 步"
    );
    expect(
      i18nInstance.t("shared_copy.progress.percentage_of_total", {
        percentage: computeProgressPercentage(0, 0),
        total: 0,
      })
    ).toBe("0%（共 0）");
    expect(
      i18nInstance.t("shared_copy.progress.percentage_of_total", {
        percentage: computeProgressPercentage(3, 10),
        total: 10,
      })
    ).toBe("30%（共 10）");
    expect(i18nInstance.t("shared_copy.duration.days", { count: 0 })).toBe("0 天");
    expect(i18nInstance.t("shared_copy.duration.days", { count: 1 })).toBe("1 天");
    expect(i18nInstance.t("shared_copy.duration.days", { count: 2 })).toBe("2 天");
    expect(i18nInstance.t("shared_copy.duration.days", { count: 14 })).toBe("14 天");

    await setLanguage("en");
    expect(i18nInstance.t("shared_copy.divider.or")).toBe("or");
    expect(i18nInstance.t("shared_copy.duration.days", { count: 1 })).toBe("1 day");
    expect(i18nInstance.t("shared_copy.duration.days", { count: 0 })).toBe("0 days");
  });

  it("localizes GroupDragOverlay orderBy and epic/work item copy without double t() or empty-key leaks", async () => {
    const { getOrderByTranslationKey, getGroupDragOverlayOrderedByParts, getGroupDragOverlayMoveMessage } =
      await loadGroupDragOverlayHelper();

    await setLanguage("en");
    const enStrict = createStrictTranslator();

    // Missing or unknown orderBy must not invoke t() or leak keys
    expect(getOrderByTranslationKey(undefined)).toBeUndefined();
    expect(getGroupDragOverlayOrderedByParts(undefined, enStrict.t)).toBeNull();
    expect(getGroupDragOverlayOrderedByParts("unknown_order", enStrict.t)).toBeNull();
    expect(enStrict.calls).toEqual([]);

    const enPriorityParts = getGroupDragOverlayOrderedByParts("-priority", enStrict.t);
    expect(enPriorityParts).toEqual({
      prefix: "This layout is ordered by ",
      label: "Priority",
      suffix: ".",
    });
    expect(enStrict.calls).toEqual(["common.priority", "shared_copy.drag_overlay.ordered_by"]);
    expect(getGroupDragOverlayMoveMessage(false, enStrict.t)).toBe("Drop here to move the work item");
    expect(getGroupDragOverlayMoveMessage(true, enStrict.t)).toBe("Drop here to move the epic");

    // Verify all configured ISSUE_ORDER_BY_OPTIONS resolve cleanly in zh-CN without double translation
    await setLanguage("zh-CN");
    const zhStrict = createStrictTranslator();

    const zhPriorityParts = getGroupDragOverlayOrderedByParts("-priority", zhStrict.t);
    expect(zhPriorityParts).toEqual({
      prefix: "此布局按",
      label: "优先级",
      suffix: "排序。",
    });
    expect(zhStrict.calls).toEqual(["common.priority", "shared_copy.drag_overlay.ordered_by"]);

    for (const orderByKey of ISSUE_ORDER_BY_KEYS) {
      const parts = getGroupDragOverlayOrderedByParts(orderByKey, zhStrict.t);
      expect(parts).not.toBeNull();
      expect(parts?.prefix).toBe("此布局按");
      expect(parts?.label.trim().length).toBeGreaterThan(0);
      expect(parts?.suffix).toBe("排序。");
    }

    expect(getGroupDragOverlayMoveMessage(false, zhStrict.t)).toBe("拖放到此处以移动工作项");
    expect(getGroupDragOverlayMoveMessage(true, zhStrict.t)).toBe("拖放到此处以移动史诗");

    // Switch back to en
    await setLanguage("en");
    const enAgainStrict = createStrictTranslator();
    expect(getGroupDragOverlayOrderedByParts("start_date", enAgainStrict.t)).toEqual({
      prefix: "This layout is ordered by ",
      label: "Start date",
      suffix: ".",
    });
    expect(getGroupDragOverlayMoveMessage(true, enAgainStrict.t)).toBe("Drop here to move the epic");
  });

  it("localizes Space deactivated user mention while preserving @ prefix and real user display names across en -> zh-CN -> en", async () => {
    const { formatEditorUserMentionLabel } = await loadSpaceMentionHelper();

    await setLanguage("en");
    const enStrict = createStrictTranslator();
    expect(formatEditorUserMentionLabel(undefined, false, enStrict.t)).toBe("@Deactivated user");
    expect(enStrict.calls).toEqual(["common.deactivated_user"]);
    expect(formatEditorUserMentionLabel("Alice Zhang", true, enStrict.t)).toBe("@Alice Zhang");
    expect(enStrict.calls).toEqual(["common.deactivated_user"]);

    await setLanguage("zh-CN");
    const zhStrict = createStrictTranslator();
    expect(formatEditorUserMentionLabel(undefined, false, zhStrict.t)).toBe("@已停用用户");
    expect(zhStrict.calls).toEqual(["common.deactivated_user"]);
    expect(formatEditorUserMentionLabel("Alice Zhang", true, zhStrict.t)).toBe("@Alice Zhang");
    expect(zhStrict.calls).toEqual(["common.deactivated_user"]);

    await setLanguage("en");
    const enAgainStrict = createStrictTranslator();
    expect(formatEditorUserMentionLabel(undefined, false, enAgainStrict.t)).toBe("@Deactivated user");
    expect(formatEditorUserMentionLabel("Alice Zhang", true, enAgainStrict.t)).toBe("@Alice Zhang");
  });

  it("localizes comment action, timestamp tooltip, and edited label and refreshes across en -> zh-CN -> en", async () => {
    const { getCommentActionLabel, formatCommentTimestampTooltip, formatCommentTimestampLabel } =
      await loadCommentDisplayHelper();
    const createdAt = "2026-03-15T14:30:00.000Z";
    const editedAt = "2026-03-15T15:00:00.000Z";

    const originalDocument = globalThis.document;
    const mockDocument = { documentElement: { lang: "en" } };
    Object.defineProperty(globalThis, "document", {
      value: mockDocument,
      configurable: true,
      writable: true,
    });

    try {
      await setLanguage("en");
      const enStrict = createStrictTranslator();
      expect(getCommentActionLabel(enStrict.t)).toBe("commented");
      const enTooltip = formatCommentTimestampTooltip(createdAt, enStrict.t, i18nInstance.language);
      expect(enTooltip).toMatch(/Mar 15, 2026 at \d{2}:\d{2}/);
      const enUnedited = formatCommentTimestampLabel(createdAt, null, enStrict.t, i18nInstance.language);
      expect(enUnedited).toContain("ago");
      expect(enUnedited).not.toContain("edited");
      const enEdited = formatCommentTimestampLabel(createdAt, editedAt, enStrict.t, i18nInstance.language);
      expect(enEdited).toBe(`${enUnedited} (edited)`);

      await setLanguage("zh-CN");
      // Keep document.documentElement.lang stale ("en") to prove explicit currentLocale drives date formatting
      mockDocument.documentElement.lang = "en";
      const zhStrict = createStrictTranslator();
      expect(getCommentActionLabel(zhStrict.t)).toBe("发表了评论");
      const zhTooltip = formatCommentTimestampTooltip(createdAt, zhStrict.t, i18nInstance.language);
      expect(zhTooltip).toMatch(/2026年3月15日 \d{2}:\d{2}/);
      expect(zhTooltip).not.toContain(" at ");
      const zhUnedited = formatCommentTimestampLabel(createdAt, null, zhStrict.t, i18nInstance.language);
      expect(zhUnedited).toContain("前");
      expect(zhUnedited).not.toContain("已编辑");
      const zhEdited = formatCommentTimestampLabel(createdAt, editedAt, zhStrict.t, i18nInstance.language);
      expect(zhEdited).toBe(`${zhUnedited}（已编辑）`);
      expect(zhEdited).not.toContain("(edited)");

      await setLanguage("en");
      mockDocument.documentElement.lang = "zh-CN";
      const enAgainStrict = createStrictTranslator();
      expect(getCommentActionLabel(enAgainStrict.t)).toBe("commented");
      const enAgainTooltip = formatCommentTimestampTooltip(createdAt, enAgainStrict.t, i18nInstance.language);
      expect(enAgainTooltip).toMatch(/Mar 15, 2026 at \d{2}:\d{2}/);
      const enAgainUnedited = formatCommentTimestampLabel(createdAt, null, enAgainStrict.t, i18nInstance.language);
      const enAgainEdited = formatCommentTimestampLabel(createdAt, editedAt, enAgainStrict.t, i18nInstance.language);
      expect(enAgainEdited).toBe(`${enAgainUnedited} (edited)`);
    } finally {
      Object.defineProperty(globalThis, "document", {
        value: originalDocument,
        configurable: true,
        writable: true,
      });
    }
  }, 15_000);

  it("formats inbox label count and spreadsheet attachment/link counts with default/0/1/2 ICU rules across en -> zh-CN -> en", async () => {
    const missingCount: number | undefined = undefined;
    await setLanguage("en");
    expect(i18nInstance.t("shared_copy.count.labels", { count: missingCount ?? 0 })).toBe("0 labels");
    expect(i18nInstance.t("shared_copy.count.labels", { count: 0 })).toBe("0 labels");
    expect(i18nInstance.t("shared_copy.count.labels", { count: 1 })).toBe("1 label");
    expect(i18nInstance.t("shared_copy.count.labels", { count: 2 })).toBe("2 labels");
    expect(i18nInstance.t("shared_copy.count.labels", { count: 4 })).toBe("4 labels");
    expect(i18nInstance.t("shared_copy.count.attachments", { count: missingCount ?? 0 })).toBe("0 attachments");
    expect(i18nInstance.t("shared_copy.count.attachments", { count: 0 })).toBe("0 attachments");
    expect(i18nInstance.t("shared_copy.count.attachments", { count: 1 })).toBe("1 attachment");
    expect(i18nInstance.t("shared_copy.count.attachments", { count: 2 })).toBe("2 attachments");
    expect(i18nInstance.t("shared_copy.count.links", { count: missingCount ?? 0 })).toBe("0 links");
    expect(i18nInstance.t("shared_copy.count.links", { count: 0 })).toBe("0 links");
    expect(i18nInstance.t("shared_copy.count.links", { count: 1 })).toBe("1 link");
    expect(i18nInstance.t("shared_copy.count.links", { count: 2 })).toBe("2 links");

    await setLanguage("zh-CN");
    expect(i18nInstance.t("shared_copy.count.labels", { count: missingCount ?? 0 })).toBe("0 个标签");
    expect(i18nInstance.t("shared_copy.count.labels", { count: 0 })).toBe("0 个标签");
    expect(i18nInstance.t("shared_copy.count.labels", { count: 1 })).toBe("1 个标签");
    expect(i18nInstance.t("shared_copy.count.labels", { count: 2 })).toBe("2 个标签");
    expect(i18nInstance.t("shared_copy.count.labels", { count: 4 })).toBe("4 个标签");
    expect(i18nInstance.t("shared_copy.count.attachments", { count: missingCount ?? 0 })).toBe("0 个附件");
    expect(i18nInstance.t("shared_copy.count.attachments", { count: 0 })).toBe("0 个附件");
    expect(i18nInstance.t("shared_copy.count.attachments", { count: 1 })).toBe("1 个附件");
    expect(i18nInstance.t("shared_copy.count.attachments", { count: 2 })).toBe("2 个附件");
    expect(i18nInstance.t("shared_copy.count.links", { count: missingCount ?? 0 })).toBe("0 个链接");
    expect(i18nInstance.t("shared_copy.count.links", { count: 0 })).toBe("0 个链接");
    expect(i18nInstance.t("shared_copy.count.links", { count: 1 })).toBe("1 个链接");
    expect(i18nInstance.t("shared_copy.count.links", { count: 2 })).toBe("2 个链接");

    await setLanguage("en");
    expect(i18nInstance.t("shared_copy.count.labels", { count: 2 })).toBe("2 labels");
    expect(i18nInstance.t("shared_copy.count.attachments", { count: 1 })).toBe("1 attachment");
    expect(i18nInstance.t("shared_copy.count.attachments", { count: 2 })).toBe("2 attachments");
    expect(i18nInstance.t("shared_copy.count.links", { count: 1 })).toBe("1 link");
    expect(i18nInstance.t("shared_copy.count.links", { count: 2 })).toBe("2 links");
  });

  it("localizes workspace switcher sidebar roles via PR #21 helper with guest fallback across en -> zh-CN -> en", async () => {
    const { getWorkspaceSidebarRoleLabel } = await loadWorkspaceRoleHelper();

    await setLanguage("en");
    const enStrict = createStrictTranslator();
    expect(getWorkspaceSidebarRoleLabel(20, enStrict.t)).toBe("Admin");
    expect(getWorkspaceSidebarRoleLabel(15, enStrict.t)).toBe("Member");
    expect(getWorkspaceSidebarRoleLabel(5, enStrict.t)).toBe("Guest");
    expect(getWorkspaceSidebarRoleLabel(999, enStrict.t)).toBe("Guest");
    expect(getWorkspaceSidebarRoleLabel(undefined, enStrict.t)).toBe("Guest");
    expect(getWorkspaceSidebarRoleLabel(null, enStrict.t)).toBe("Guest");

    await setLanguage("zh-CN");
    const zhStrict = createStrictTranslator();
    expect(getWorkspaceSidebarRoleLabel(20, zhStrict.t)).toBe("管理员");
    expect(getWorkspaceSidebarRoleLabel(15, zhStrict.t)).toBe("成员");
    expect(getWorkspaceSidebarRoleLabel(5, zhStrict.t)).toBe("访客");
    expect(getWorkspaceSidebarRoleLabel(999, zhStrict.t)).toBe("访客");
    expect(getWorkspaceSidebarRoleLabel(undefined, zhStrict.t)).toBe("访客");
    expect(getWorkspaceSidebarRoleLabel(null, zhStrict.t)).toBe("访客");

    await setLanguage("en");
    const enAgainStrict = createStrictTranslator();
    expect(getWorkspaceSidebarRoleLabel(20, enAgainStrict.t)).toBe("Admin");
    expect(getWorkspaceSidebarRoleLabel(undefined, enAgainStrict.t)).toBe("Guest");
  });
});
