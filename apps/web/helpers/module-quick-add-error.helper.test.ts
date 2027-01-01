/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getLinkUrlFieldError,
  getStickyEditorPlaceholder,
  isDateOrderValidationErrorText,
  resolveModuleErrorMessage,
  resolveModuleLinkErrorMessage,
  resolveQuickAddIssueErrorMessage,
} from "./module-quick-add-error.helper";

const EN_MESSAGES: Record<string, string> = {
  "stickies_links_errors.sticky.placeholder": "Click to type here",
  "stickies_links_errors.link.duplicate_url": "This URL already exists for this module.",
  "stickies_links_errors.module.name_already_exists": "A module with this name already exists.",
  "stickies_links_errors.module.archived_cannot_update": "Archived modules cannot be updated.",
  "stickies_links_errors.module.not_found": "Module not found.",
  "stickies_links_errors.module.invalid_date_range": "Start date cannot be later than target date.",
  "stickies_links_errors.module.invalid_html": "Description content is invalid.",
  "stickies_links_errors.quick_add.create_error": "Work item could not be created. Please try again.",
  "stickies_links_errors.quick_add.epic_create_error": "Epic could not be created. Please try again.",
  "stickies_links_errors.quick_add.add_existing_error": "Work items could not be added. Please try again.",
  "link.modal.url.required": "URL is required",
  "common.url_is_invalid": "URL is invalid",
  "common.error.message": "Something went wrong. Please try again.",
  "module_create_update.toasts.create_error": "Module could not be created. Please try again.",
  "module_create_update.toasts.update_error": "Module could not be updated. Please try again.",
  "work_item_activity.errors.invalid_url": "Invalid URL format.",
  "work_item_activity.errors.permission_denied": "You do not have permission to perform this action.",
  "issue.layouts.calendar.due_before_start": "Due date cannot be earlier than start date.",
};

const ZH_MESSAGES: Record<string, string> = {
  "stickies_links_errors.sticky.placeholder": "点击此处输入",
  "stickies_links_errors.link.duplicate_url": "此模块中已存在该链接。",
  "stickies_links_errors.module.name_already_exists": "已存在同名模块。",
  "stickies_links_errors.module.archived_cannot_update": "无法更新已归档的模块。",
  "stickies_links_errors.module.not_found": "未找到该模块。",
  "stickies_links_errors.module.invalid_date_range": "开始日期不能晚于目标日期。",
  "stickies_links_errors.module.invalid_html": "描述内容无效。",
  "stickies_links_errors.quick_add.create_error": "无法创建工作项，请重试。",
  "stickies_links_errors.quick_add.epic_create_error": "无法创建史诗，请重试。",
  "stickies_links_errors.quick_add.add_existing_error": "无法添加工作项，请重试。",
  "link.modal.url.required": "URL 为必填项",
  "common.url_is_invalid": "URL 无效",
  "common.error.message": "发生错误，请重试。",
  "module_create_update.toasts.create_error": "无法创建模块。请重试。",
  "module_create_update.toasts.update_error": "无法更新模块。请重试。",
  "work_item_activity.errors.invalid_url": "链接地址格式无效。",
  "work_item_activity.errors.permission_denied": "您没有权限执行此操作。",
  "issue.layouts.calendar.due_before_start": "截止日期不能早于开始日期。",
};

const tEn = (key: string) => EN_MESSAGES[key] ?? key;
const tZh = (key: string) => ZH_MESSAGES[key] ?? key;

describe("getStickyEditorPlaceholder", () => {
  it("returns localized placeholder when content is empty and switches live between en and zh-CN", () => {
    let activeT = tEn;
    assert.equal(getStickyEditorPlaceholder(true, activeT), "Click to type here");

    activeT = tZh;
    assert.equal(getStickyEditorPlaceholder(true, activeT), "点击此处输入");

    activeT = tEn;
    assert.equal(getStickyEditorPlaceholder(true, activeT), "Click to type here");
  });

  it("returns empty string when sticky already has user content in both locales", () => {
    assert.equal(getStickyEditorPlaceholder(false, tEn), "");
    assert.equal(getStickyEditorPlaceholder(false, tZh), "");
  });
});

describe("getLinkUrlFieldError", () => {
  it("returns required message for missing URL and invalid format message for non-required errors", () => {
    assert.equal(getLinkUrlFieldError(undefined, tEn), undefined);
    assert.equal(getLinkUrlFieldError(undefined, tZh), undefined);

    // Missing URL must report required error, not invalid format
    assert.equal(getLinkUrlFieldError({ type: "required", message: "stale" }, tEn), "URL is required");
    assert.equal(getLinkUrlFieldError({ type: "required", message: "stale" }, tZh), "URL 为必填项");

    // Format / pattern / custom validation errors retain invalid URL semantics
    assert.equal(getLinkUrlFieldError({ type: "pattern" }, tEn), "URL is invalid");
    assert.equal(getLinkUrlFieldError({ type: "validate" }, tZh), "URL 无效");
  });
});

describe("resolveModuleLinkErrorMessage", () => {
  it("maps known backend module link errors accurately in both en and zh-CN", () => {
    const invalidUrlErr = { status: 400, data: { error: "Invalid URL format." } };
    assert.equal(
      resolveModuleLinkErrorMessage(invalidUrlErr, tZh, "zh-CN", tZh("common.error.message")),
      "链接地址格式无效。"
    );
    assert.equal(
      resolveModuleLinkErrorMessage(invalidUrlErr, tEn, "en", tEn("common.error.message")),
      "Invalid URL format."
    );

    const duplicateErr = { status: 400, data: { error: ["URL already exists."] } };
    assert.equal(
      resolveModuleLinkErrorMessage(duplicateErr, tZh, "zh-CN", tZh("common.error.message")),
      "此模块中已存在该链接。"
    );
    assert.equal(
      resolveModuleLinkErrorMessage(duplicateErr, tEn, "en", tEn("common.error.message")),
      "This URL already exists for this module."
    );

    const forbiddenErr = { status: 403, data: { detail: "Permission denied" } };
    assert.equal(
      resolveModuleLinkErrorMessage(forbiddenErr, tZh, "zh-CN", tZh("common.error.message")),
      "您没有权限执行此操作。"
    );
  });

  it("falls back safely in zh-CN for unknown English, mixed EN/ZH, empty, null, and sensitive payloads", () => {
    assert.equal(
      resolveModuleLinkErrorMessage(
        { data: { error: "Unexpected link backend error" } },
        tZh,
        "zh-CN",
        tZh("common.error.message")
      ),
      "发生错误，请重试。"
    );
    assert.equal(
      resolveModuleLinkErrorMessage(
        { data: { error: 'Link "设计文档" could not be saved' } },
        tZh,
        "zh-CN",
        tZh("common.error.message")
      ),
      "发生错误，请重试。"
    );
    assert.equal(resolveModuleLinkErrorMessage(null, tZh, "zh-CN", tZh("common.error.message")), "发生错误，请重试。");
    assert.equal(resolveModuleLinkErrorMessage({}, tZh, "zh-CN", tZh("common.error.message")), "发生错误，请重试。");
    // English preserves safe raw error message, but still blocks sensitive tokens
    assert.equal(
      resolveModuleLinkErrorMessage({ data: { error: "Custom link error" } }, tEn, "en", tEn("common.error.message")),
      "Custom link error"
    );
    assert.equal(
      resolveModuleLinkErrorMessage(
        { data: { error: "Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig" } },
        tEn,
        "en",
        tEn("common.error.message")
      ),
      "Something went wrong. Please try again."
    );
  });
});

describe("resolveModuleErrorMessage", () => {
  it("maps known backend module create/update errors in en and zh-CN", () => {
    const createFallbackZh = tZh("module_create_update.toasts.create_error");
    const updateFallbackZh = tZh("module_create_update.toasts.update_error");

    assert.equal(
      resolveModuleErrorMessage({ error: "Module with this name already exists" }, tZh, "zh-CN", createFallbackZh),
      "已存在同名模块。"
    );
    assert.equal(
      resolveModuleErrorMessage(
        { error: "Module with this name already exists" },
        tEn,
        "en",
        tEn("module_create_update.toasts.create_error")
      ),
      "A module with this name already exists."
    );
    assert.equal(
      resolveModuleErrorMessage({ error: "Archived module cannot be updated" }, tZh, "zh-CN", updateFallbackZh),
      "无法更新已归档的模块。"
    );
    assert.equal(
      resolveModuleErrorMessage({ error: "Module not found" }, tZh, "zh-CN", updateFallbackZh),
      "未找到该模块。"
    );
    assert.equal(
      resolveModuleErrorMessage(
        { non_field_errors: ["Start date cannot exceed target date"] },
        tZh,
        "zh-CN",
        updateFallbackZh
      ),
      "开始日期不能晚于目标日期。"
    );
    assert.equal(
      resolveModuleErrorMessage({ error: "html content is not valid" }, tZh, "zh-CN", updateFallbackZh),
      "描述内容无效。"
    );
    assert.equal(
      resolveModuleErrorMessage(
        { detail: "You do not have permission to perform this action." },
        tZh,
        "zh-CN",
        updateFallbackZh
      ),
      "您没有权限执行此操作。"
    );
  });

  it("falls back for unknown English, mixed EN/ZH, empty, and object errors in zh-CN", () => {
    const updateFallbackZh = tZh("module_create_update.toasts.update_error");
    assert.equal(
      resolveModuleErrorMessage({ detail: 'Module "Q1 规划" could not be updated' }, tZh, "zh-CN", updateFallbackZh),
      "无法更新模块。请重试。"
    );
    assert.equal(resolveModuleErrorMessage(undefined, tZh, "zh-CN", updateFallbackZh), "无法更新模块。请重试。");
    assert.equal(resolveModuleErrorMessage({ nested: {} }, tZh, "zh-CN", updateFallbackZh), "无法更新模块。请重试。");
    assert.equal(
      resolveModuleErrorMessage(
        { detail: "Custom backend validation message" },
        tEn,
        "en",
        tEn("module_create_update.toasts.update_error")
      ),
      "Custom backend validation message"
    );
  });
});

describe("resolveQuickAddIssueErrorMessage", () => {
  it("maps known work item and calendar quick-add errors and falls back cleanly in zh-CN and en", () => {
    const workItemFallbackZh = tZh("stickies_links_errors.quick_add.create_error");
    const epicFallbackZh = tZh("stickies_links_errors.quick_add.epic_create_error");
    const calendarFallbackZh = tZh("stickies_links_errors.quick_add.add_existing_error");

    assert.equal(
      resolveQuickAddIssueErrorMessage({ status: 403 }, tZh, "zh-CN", workItemFallbackZh, "work_item"),
      "您没有权限执行此操作。"
    );
    assert.equal(
      resolveQuickAddIssueErrorMessage(
        { response: { data: { error: "target_date cannot be earlier than start_date" } } },
        tZh,
        "zh-CN",
        calendarFallbackZh,
        "calendar"
      ),
      "截止日期不能早于开始日期。"
    );
    assert.equal(
      resolveQuickAddIssueErrorMessage(
        new Error("Request failed with status code 500"),
        tZh,
        "zh-CN",
        workItemFallbackZh,
        "work_item"
      ),
      "无法创建工作项，请重试。"
    );
    assert.equal(
      resolveQuickAddIssueErrorMessage(
        new Error("Request failed with status code 500"),
        tZh,
        "zh-CN",
        epicFallbackZh,
        "work_item"
      ),
      "无法创建史诗，请重试。"
    );
    assert.equal(
      resolveQuickAddIssueErrorMessage(
        { message: 'Issue "测试任务" failed' },
        tZh,
        "zh-CN",
        calendarFallbackZh,
        "calendar"
      ),
      "无法添加工作项，请重试。"
    );
    assert.equal(
      resolveQuickAddIssueErrorMessage(
        new Error("Network Error"),
        tEn,
        "en",
        tEn("stickies_links_errors.quick_add.create_error"),
        "work_item"
      ),
      "Network Error"
    );
  });

  it("matches real backend date order errors and known equivalents without misreporting unrelated date errors", () => {
    const calendarFallbackZh = tZh("stickies_links_errors.quick_add.add_existing_error");
    const calendarFallbackEn = tEn("stickies_links_errors.quick_add.add_existing_error");
    const workItemFallbackZh = tZh("stickies_links_errors.quick_add.create_error");
    const moduleUpdateFallbackZh = tZh("module_create_update.toasts.update_error");

    // Direct predicate positive cases
    for (const positive of [
      "Start date cannot exceed target date",
      "Start date cannot exceed target date.",
      "target_date cannot be earlier than start_date",
      "Due date cannot be before start date",
      "start_date must be before target_date",
      "Target date must be after start date",
      "start_date is later than due_date",
    ]) {
      assert.equal(isDateOrderValidationErrorText(positive), true, `Expected positive match for: ${positive}`);
    }

    // Direct predicate negative cases
    for (const negative of [
      "Unrecognized due date format",
      "start_date must be provided",
      "target_date unavailable",
      "Invalid start_date format",
      "start_date and target_date are required",
      "Failed to update target_date",
    ]) {
      assert.equal(isDateOrderValidationErrorText(negative), false, `Expected negative match for: ${negative}`);
    }

    // Real backend shapes: { message } (views/issue/base.py:1201) and { non_field_errors: [...] } (serializers/issue.py:149)
    assert.equal(
      resolveQuickAddIssueErrorMessage(
        { message: "Start date cannot exceed target date" },
        tZh,
        "zh-CN",
        calendarFallbackZh,
        "calendar"
      ),
      "截止日期不能早于开始日期。"
    );
    assert.equal(
      resolveQuickAddIssueErrorMessage(
        { non_field_errors: ["Start date cannot exceed target date"] },
        tZh,
        "zh-CN",
        calendarFallbackZh,
        "calendar"
      ),
      "截止日期不能早于开始日期。"
    );
    assert.equal(
      resolveQuickAddIssueErrorMessage(
        { response: { data: { non_field_errors: ["Start date cannot exceed target date"] } } },
        tZh,
        "zh-CN",
        workItemFallbackZh,
        "work_item"
      ),
      "截止日期不能早于开始日期。"
    );
    assert.equal(
      resolveQuickAddIssueErrorMessage(
        { message: "Start date cannot exceed target date" },
        tEn,
        "en",
        calendarFallbackEn,
        "calendar"
      ),
      "Due date cannot be earlier than start date."
    );

    // Negative cases: unrelated date format / missing / unavailable errors must NOT be misreported as date order errors
    for (const unrelated of [
      { message: "Unrecognized due date format" },
      { non_field_errors: ["start_date must be provided"] },
      { error: "target_date unavailable" },
    ]) {
      assert.equal(
        resolveQuickAddIssueErrorMessage(unrelated, tZh, "zh-CN", calendarFallbackZh, "calendar"),
        calendarFallbackZh
      );
      assert.equal(resolveModuleErrorMessage(unrelated, tZh, "zh-CN", moduleUpdateFallbackZh), moduleUpdateFallbackZh);
    }

    // English preserves safe raw error text for unrelated date errors
    assert.equal(
      resolveQuickAddIssueErrorMessage(
        { message: "Unrecognized due date format" },
        tEn,
        "en",
        calendarFallbackEn,
        "calendar"
      ),
      "Unrecognized due date format"
    );
    assert.equal(
      resolveQuickAddIssueErrorMessage(
        { non_field_errors: ["start_date must be provided"] },
        tEn,
        "en",
        calendarFallbackEn,
        "calendar"
      ),
      "start_date must be provided"
    );
    assert.equal(
      resolveQuickAddIssueErrorMessage({ error: "target_date unavailable" }, tEn, "en", calendarFallbackEn, "calendar"),
      "target_date unavailable"
    );

    // 403 permission priority beats date order messages
    assert.equal(
      resolveQuickAddIssueErrorMessage(
        { status: 403, message: "Start date cannot exceed target date" },
        tZh,
        "zh-CN",
        calendarFallbackZh,
        "calendar"
      ),
      "您没有权限执行此操作。"
    );
  });
});
