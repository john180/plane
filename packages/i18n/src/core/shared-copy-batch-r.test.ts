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

async function loadGroupDragOverlayHelper(): Promise<TGroupDragOverlayHelperModule> {
  return (await import(pathToFileURL(GROUP_DRAG_OVERLAY_HELPER_PATH).href)) as TGroupDragOverlayHelperModule;
}

async function loadSingleProgressHelper(): Promise<TSingleProgressHelperModule> {
  return (await import(pathToFileURL(SINGLE_PROGRESS_HELPER_PATH).href)) as TSingleProgressHelperModule;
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
    expect(computeProgressPercentage(3, 10)).toBe(30);
    expect(computeProgressPercentage(5, 5)).toBe(100);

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
});
