/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { TTranslationKeys } from "../types";
import {
  createLocalizedErrorState,
  initPromise,
  resolveDragDropErrorKey,
  resolveDragDropErrorMessage,
  setLanguage,
  translate,
} from "./index";

const VALIDATION_FILE = path.resolve(__dirname, "../../../utils/src/validation.ts");
const SPECIAL_CHARACTERS = "< > ' \" { } [ ] * ^ ! # %";

describe("Batch J: shared drag-and-drop, store errors, navigation & validation i18n", () => {
  afterEach(async () => {
    await setLanguage("en");
  });

  it("maps known drag-and-drop HTTP errors and falls back safely without echoing raw err.detail", async () => {
    await initPromise;

    await setLanguage("en");
    expect(resolveDragDropErrorKey({ status: 403 })).toBe("shared_errors.drag_and_drop.permission_denied");
    expect(resolveDragDropErrorKey({ response: { status: 404 } })).toBe("shared_errors.drag_and_drop.not_found");
    expect(resolveDragDropErrorKey({ status: 429 })).toBe("shared_errors.drag_and_drop.rate_limited");
    expect(resolveDragDropErrorMessage({ status: 403 }, translate)).toBe(
      "You do not have permission to update this work item."
    );

    const rawBackendError = {
      status: 500,
      detail: "Internal SQL error: relation work_items_secret does not exist",
    };
    const enFallback = resolveDragDropErrorMessage(rawBackendError, translate);
    expect(enFallback).toBe("Failed to perform this action");
    expect(enFallback).not.toContain("SQL");
    expect(enFallback).not.toContain("work_items_secret");

    await setLanguage("zh-CN");
    expect(resolveDragDropErrorMessage({ status: 403 }, translate)).toBe("您无权更新此工作项。");
    expect(resolveDragDropErrorMessage({ response: { status: 404 } }, translate)).toBe("未找到该工作项或目标分组。");
    expect(resolveDragDropErrorMessage({ status: 429 }, translate)).toBe("请求过于频繁，请稍后重试。");

    const zhFallback = resolveDragDropErrorMessage(rawBackendError, translate);
    expect(zhFallback).toBe("无法执行此操作");
    expect(zhFallback).not.toContain("SQL");
    expect(zhFallback).not.toContain("work_items_secret");
  });

  it("updates LocalizedErrorState.message immediately on runtime language switch while preserving status", async () => {
    await initPromise;
    await setLanguage("en");

    const storeErrors = [
      {
        state: createLocalizedErrorState("error", "shared_errors.store.estimates_fetch_failed"),
        status: "error",
        en: "Error fetching estimates",
        zh: "获取估算失败",
      },
      {
        state: createLocalizedErrorState("error", "shared_errors.store.estimate_create_failed"),
        status: "error",
        en: "Error creating estimate",
        zh: "创建估算失败",
      },
      {
        state: createLocalizedErrorState("error", "shared_errors.store.estimate_delete_failed"),
        status: "error",
        en: "Error deleting estimate",
        zh: "删除估算失败",
      },
      {
        state: createLocalizedErrorState("error", "shared_errors.store.instance_fetch_failed"),
        status: "error",
        en: "Failed to fetch instance info",
        zh: "获取实例信息失败",
      },
      {
        state: createLocalizedErrorState("user-fetch-error", "shared_errors.store.current_user_fetch_failed"),
        status: "user-fetch-error",
        en: "Failed to fetch current user",
        zh: "获取当前用户信息失败",
      },
      {
        state: createLocalizedErrorState("user-update-error", "shared_errors.store.current_user_update_failed"),
        status: "user-update-error",
        en: "Failed to update current user",
        zh: "更新当前用户信息失败",
      },
      {
        state: createLocalizedErrorState("user-profile-fetch-error", "shared_errors.store.user_profile_fetch_failed"),
        status: "user-profile-fetch-error",
        en: "Failed to fetch user profile",
        zh: "获取个人资料失败",
      },
      {
        state: createLocalizedErrorState("user-profile-update-error", "shared_errors.store.user_profile_update_failed"),
        status: "user-profile-update-error",
        en: "Failed to update user profile",
        zh: "更新个人资料失败",
      },
      {
        state: createLocalizedErrorState(
          "user-profile-onboard-finish-error",
          "shared_errors.store.user_onboarding_finish_failed"
        ),
        status: "user-profile-onboard-finish-error",
        en: "Failed to finish user onboarding",
        zh: "完成新用户引导失败",
      },
      {
        state: createLocalizedErrorState(
          "user-profile-tour-complete-error",
          "shared_errors.store.user_tour_update_failed"
        ),
        status: "user-profile-tour-complete-error",
        en: "Failed to update product tour status",
        zh: "更新产品导览状态失败",
      },
      {
        state: createLocalizedErrorState(
          "user-profile-theme-update-error",
          "shared_errors.store.user_theme_update_failed"
        ),
        status: "user-profile-theme-update-error",
        en: "Failed to update user profile theme",
        zh: "更新个人资料主题失败",
      },
      {
        state: createLocalizedErrorState("error", "shared_errors.store.user_settings_fetch_failed"),
        status: "error",
        en: "Failed to fetch user settings",
        zh: "获取用户设置失败",
      },
    ];

    for (const item of storeErrors) {
      expect(item.state.status).toBe(item.status);
      expect(item.state.message).toBe(item.en);
    }

    await setLanguage("zh-CN");
    for (const item of storeErrors) {
      expect(item.state.status).toBe(item.status);
      expect(item.state.message).toBe(item.zh);
    }

    await setLanguage("en");
    for (const item of storeErrors) {
      expect(item.state.message).toBe(item.en);
    }
  });

  it("renders navigation leave confirmation messages in both en and zh-CN", async () => {
    await initPromise;

    await setLanguage("en");
    expect(translate("shared_errors.navigation.unsaved_changes_confirm")).toBe(
      "Are you sure you want to leave? Changes you made may not be saved."
    );
    expect(translate("shared_errors.navigation.bulk_selection_leave_confirm")).toBe(
      "Are you sure you want to leave? Your current bulk operation selections will be lost."
    );

    await setLanguage("zh-CN");
    expect(translate("shared_errors.navigation.unsaved_changes_confirm")).toBe(
      "您确定要离开吗？您所做的更改可能不会被保存。"
    );
    expect(translate("shared_errors.navigation.bulk_selection_leave_confirm")).toBe(
      "您确定要离开吗？您当前的批量操作选择将会丢失。"
    );
  });

  it("returns stable translation keys from validateCompanyName and resolves them in en and zh-CN", async () => {
    await initPromise;

    const validationSource = fs.readFileSync(VALIDATION_FILE, "utf-8");
    const requiredKey: TTranslationKeys = "shared_errors.validation.company_name.required";
    const maxLenKey: TTranslationKeys = "shared_errors.validation.company_name.max_length";
    const specialKey: TTranslationKeys = "shared_errors.validation.company_name.special_characters";
    const allowedKey: TTranslationKeys = "shared_errors.validation.company_name.allowed_characters";
    const alphaKey: TTranslationKeys = "shared_errors.validation.company_name.alphanumeric";

    for (const key of [requiredKey, maxLenKey, specialKey, allowedKey, alphaKey]) {
      expect(validationSource).toContain(`"${key}"`);
    }

    await setLanguage("en");
    expect(translate(requiredKey)).toBe("Company name is required");
    expect(translate(maxLenKey)).toBe("Company name must be 80 characters or less");
    const enSpecial = translate(specialKey, { characters: SPECIAL_CHARACTERS });
    expect(enSpecial).toContain("Company name cannot contain special characters like");
    expect(enSpecial.includes(SPECIAL_CHARACTERS) || enSpecial.includes("{characters}")).toBe(true);
    expect(translate(allowedKey)).toBe(
      "Company name can only contain letters, numbers, spaces, hyphens, and underscores"
    );
    expect(translate(alphaKey)).toBe("Company name must contain at least one letter or number");

    await setLanguage("zh-CN");
    expect(translate(requiredKey)).toBe("公司名称为必填项");
    expect(translate(maxLenKey)).toBe("公司名称不能超过 80 个字符");
    const zhSpecial = translate(specialKey, { characters: SPECIAL_CHARACTERS });
    expect(zhSpecial).toContain("公司名称不能包含");
    expect(zhSpecial.includes(SPECIAL_CHARACTERS) || zhSpecial.includes("{characters}")).toBe(true);
    expect(translate(allowedKey)).toBe("公司名称只能包含字母、数字、空格、连字符和下划线");
    expect(translate(alphaKey)).toBe("公司名称必须至少包含一个字母或数字");
  });
});
