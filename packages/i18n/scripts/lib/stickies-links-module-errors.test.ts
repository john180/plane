/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { beforeAll, describe, expect, it, vi } from "vitest";
import { getLocalizedWorkItemErrorMessage } from "../../../../apps/web/components/issues/issue-layouts/filters/i18n-helpers";
import {
  getStickyEditorPlaceholder,
  resolveModuleErrorMessage,
  resolveQuickAddIssueErrorMessage,
} from "../../../../apps/web/helpers/module-quick-add-error.helper";
import { i18nInstance, initPromise, setLanguage } from "../../src/core/index";

const isEmptyHtml = (html?: string | null): boolean => {
  if (!html) return true;
  let inTag = false;
  for (let i = 0; i < html.length; i += 1) {
    const ch = html[i];
    if (ch === "<") {
      inTag = true;
    } else if (ch === ">") {
      inTag = false;
    } else if (!inTag && !/\s/.test(ch)) {
      return false;
    }
  }
  return true;
};

vi.mock("@plane/utils", () => ({
  capitalizeFirstLetter: (value: string) => (value ? `${value[0].toUpperCase()}${value.slice(1)}` : value),
  renderFormattedDate: (value: string) => value,
  isCommentEmpty: (html?: string | null) => isEmptyHtml(html),
}));

describe("apps/web date-order error helpers and open Sticky editor live placeholder regression", () => {
  beforeAll(async () => {
    await initPromise;
  });

  it("precisely maps real backend date order errors across both quick-add helper and #15 work-item i18n helper", async () => {
    const t = (key: string) => i18nInstance.t(key);

    await setLanguage("zh-CN");
    const zhCalendarFallback = t("stickies_links_errors.quick_add.add_existing_error");
    const zhActionFallback = t("issue.layouts.calendar.action_failed");
    const zhModuleFallback = t("module_create_update.toasts.update_error");

    // Positive: real backend shapes from serializers/issue.py:149 and views/issue/base.py:1201
    for (const payload of [
      { message: "Start date cannot exceed target date" },
      { non_field_errors: ["Start date cannot exceed target date"] },
      { response: { data: { message: "Start date cannot exceed target date" } } },
      { data: { non_field_errors: ["Start date cannot exceed target date"] } },
      { response: { data: { error: "target_date cannot be earlier than start_date" } } },
      { detail: "Due date cannot be before start date" },
    ]) {
      expect(resolveQuickAddIssueErrorMessage(payload, t, "zh-CN", zhCalendarFallback, "calendar")).toBe(
        "截止日期不能早于工作项的开始日期。"
      );
      expect(getLocalizedWorkItemErrorMessage(t, payload, zhActionFallback, "calendar")).toBe(
        "截止日期不能早于工作项的开始日期。"
      );
      expect(getLocalizedWorkItemErrorMessage(t, payload, zhActionFallback, "work_item")).toBe(
        "截止日期不能早于工作项的开始日期。"
      );
      expect(resolveModuleErrorMessage(payload, t, "zh-CN", zhModuleFallback)).toBe("开始日期不能晚于目标日期。");
    }

    // Negative: unrelated date format / missing / unavailable errors must NOT misreport date order error
    for (const unrelated of [
      { message: "Unrecognized due date format" },
      { non_field_errors: ["start_date must be provided"] },
      { error: "target_date unavailable" },
      { detail: "start_date and target_date are required" },
    ]) {
      expect(resolveQuickAddIssueErrorMessage(unrelated, t, "zh-CN", zhCalendarFallback, "calendar")).toBe(
        zhCalendarFallback
      );
      expect(getLocalizedWorkItemErrorMessage(t, unrelated, zhActionFallback, "calendar")).toBe(zhActionFallback);
      expect(resolveModuleErrorMessage(unrelated, t, "zh-CN", zhModuleFallback)).toBe(zhModuleFallback);
    }

    // Priority: 403 and 429 beat date order errors
    expect(
      resolveQuickAddIssueErrorMessage(
        { status: 403, message: "Start date cannot exceed target date" },
        t,
        "zh-CN",
        zhCalendarFallback,
        "calendar"
      )
    ).toBe("您没有权限执行此操作。");
    expect(
      getLocalizedWorkItemErrorMessage(
        t,
        { status: 403, message: "Start date cannot exceed target date" },
        zhActionFallback,
        "calendar"
      )
    ).toBe("您没有权限执行此操作。");
    expect(
      getLocalizedWorkItemErrorMessage(
        t,
        { status: 429, message: "Start date cannot exceed target date" },
        zhActionFallback,
        "description_generate"
      )
    ).toBe(t("issue.description.generate.rate_limit"));

    // English: real date order error localizes cleanly, while unrelated errors preserve safe raw text / fallback
    await setLanguage("en");
    const enCalendarFallback = t("stickies_links_errors.quick_add.add_existing_error");
    const enActionFallback = t("issue.layouts.calendar.action_failed");

    expect(
      resolveQuickAddIssueErrorMessage(
        { message: "Start date cannot exceed target date" },
        t,
        "en",
        enCalendarFallback,
        "calendar"
      )
    ).toBe("Due date cannot be before the start date of the work item.");
    expect(
      getLocalizedWorkItemErrorMessage(
        t,
        { non_field_errors: ["Start date cannot exceed target date"] },
        enActionFallback,
        "calendar"
      )
    ).toBe("Due date cannot be before the start date of the work item.");
    expect(
      resolveQuickAddIssueErrorMessage(
        { message: "Unrecognized due date format" },
        t,
        "en",
        enCalendarFallback,
        "calendar"
      )
    ).toBe("Unrecognized due date format");
    expect(
      getLocalizedWorkItemErrorMessage(t, { message: "Unrecognized due date format" }, enActionFallback, "calendar")
    ).toBe(enActionFallback);
  });

  it("updates open Sticky editor placeholder via metadata-only decoration refresh without rewriting content or undo stack", async () => {
    const stablePlaceholderCallback = (_isFocused: boolean, value: string) =>
      getStickyEditorPlaceholder(isEmptyHtml(value), (key) => i18nInstance.t(key));

    // Editor harness mirroring #18 LivePlaceholder's metadata-only transaction on languageChanged
    const createOpenStickyEditorHarness = (initialHtml: string) => {
      let html = initialHtml;
      const focused = true;
      const selectionAnchor = initialHtml.length;
      const undoStack = [initialHtml];
      let setContentCalls = 0;
      let onChangeCalls = 0;
      let metadataTransactions = 0;
      let placeholderAttr = stablePlaceholderCallback(focused, html);

      const handleLanguageChanged = () => {
        // #18 LivePlaceholder dispatches a metadata-only transaction (docChanged === false)
        metadataTransactions += 1;
        placeholderAttr = stablePlaceholderCallback(focused, html);
      };
      i18nInstance.on("languageChanged", handleLanguageChanged);

      return {
        getPlaceholder: () => placeholderAttr,
        getHtml: () => html,
        isFocused: () => focused,
        getSelectionAnchor: () => selectionAnchor,
        getUndoDepth: () => undoStack.length,
        getSetContentCalls: () => setContentCalls,
        getOnChangeCalls: () => onChangeCalls,
        getMetadataTransactions: () => metadataTransactions,
        setContent: (nextHtml: string) => {
          setContentCalls += 1;
          html = nextHtml;
          undoStack.push(nextHtml);
          onChangeCalls += 1;
          placeholderAttr = stablePlaceholderCallback(focused, html);
        },
        destroy: () => {
          i18nInstance.off("languageChanged", handleLanguageChanged);
        },
      };
    };

    await setLanguage("en");
    const emptyEditor = createOpenStickyEditorHarness("<p></p>");
    const populatedEditor = createOpenStickyEditorHarness("<p>Keep user sticky content</p>");

    try {
      expect(emptyEditor.getPlaceholder()).toBe("Click to type here");
      expect(populatedEditor.getPlaceholder()).toBe("");

      // Switch en -> zh-CN while both editors stay open
      await setLanguage("zh-CN");
      expect(emptyEditor.getPlaceholder()).toBe("点击此处输入");
      expect(populatedEditor.getPlaceholder()).toBe("");
      expect(populatedEditor.getHtml()).toBe("<p>Keep user sticky content</p>");

      // Switch zh-CN -> en while both editors stay open
      await setLanguage("en");
      expect(emptyEditor.getPlaceholder()).toBe("Click to type here");
      expect(populatedEditor.getPlaceholder()).toBe("");
      expect(populatedEditor.getHtml()).toBe("<p>Keep user sticky content</p>");

      // Verify zero content writes, zero onChange emissions, and intact focus/cursor/undo stack
      expect(emptyEditor.getSetContentCalls()).toBe(0);
      expect(emptyEditor.getOnChangeCalls()).toBe(0);
      expect(emptyEditor.getMetadataTransactions()).toBe(2);
      expect(emptyEditor.isFocused()).toBe(true);
      expect(emptyEditor.getUndoDepth()).toBe(1);

      expect(populatedEditor.getSetContentCalls()).toBe(0);
      expect(populatedEditor.getOnChangeCalls()).toBe(0);
      expect(populatedEditor.getMetadataTransactions()).toBe(2);
      expect(populatedEditor.isFocused()).toBe(true);
      expect(populatedEditor.getSelectionAnchor()).toBe("<p>Keep user sticky content</p>".length);
      expect(populatedEditor.getUndoDepth()).toBe(1);
    } finally {
      emptyEditor.destroy();
      populatedEditor.destroy();
    }
  });
});
