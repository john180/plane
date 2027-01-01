/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import type { TTranslationKeys } from "../types";
import { i18nInstance, initPromise, setLanguage } from "./index";
import { createLocalizedErrorState, resolveDragDropErrorKey, resolveDragDropErrorMessage } from "./localized-errors";

const REPO_ROOT = path.resolve(__dirname, "../../../..");
const SETUP_FORM_FILE = path.join(REPO_ROOT, "apps/admin/components/instance/setup-form.tsx");

type TValidationModule = {
  SPECIAL_CHARACTERS: string;
  validateCompanyName: (companyName: string, required?: boolean) => true | string;
};

async function importValidationModule(): Promise<TValidationModule> {
  const validationPath = path.join(REPO_ROOT, "packages/utils/src/validation.ts");
  return (await import(pathToFileURL(validationPath).href)) as TValidationModule;
}

function translateKey(key: TTranslationKeys, params?: Record<string, unknown>): string {
  const result = params === undefined ? i18nInstance.t(key) : i18nInstance.t(key, params);
  return typeof result === "string" ? result : String(result);
}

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
    expect(resolveDragDropErrorMessage({ status: 403 }, translateKey)).toBe(
      "You do not have permission to update this work item."
    );
    expect(resolveDragDropErrorMessage({ response: { status: 404 } }, translateKey)).toBe(
      "The work item or target group could not be found."
    );
    expect(resolveDragDropErrorMessage({ status: 429 }, translateKey)).toBe(
      "Too many requests. Please try again later."
    );

    const rawBackendError = {
      status: 500,
      detail: "Internal SQL error: relation work_items_secret does not exist",
    };
    const enFallback = resolveDragDropErrorMessage(rawBackendError, translateKey);
    expect(enFallback).toBe("Failed to perform this action");
    expect(enFallback).not.toContain("SQL");
    expect(enFallback).not.toContain("work_items_secret");

    await setLanguage("zh-CN");
    expect(resolveDragDropErrorMessage({ status: 403 }, translateKey)).toBe("您无权更新此工作项。");
    expect(resolveDragDropErrorMessage({ response: { status: 404 } }, translateKey)).toBe("未找到该工作项或目标分组。");
    expect(resolveDragDropErrorMessage({ status: 429 }, translateKey)).toBe("请求过于频繁，请稍后重试。");

    const zhFallback = resolveDragDropErrorMessage(rawBackendError, translateKey);
    expect(zhFallback).toBe("无法执行此操作");
    expect(zhFallback).not.toContain("SQL");
    expect(zhFallback).not.toContain("work_items_secret");
  });

  it("updates LocalizedErrorState.message immediately on zh-CN -> en -> zh-CN switch while preserving status and data", async () => {
    await initPromise;
    await setLanguage("zh-CN");

    const payload = { code: "E_STORE_500", retryable: true };
    const storeErrors = [
      {
        state: createLocalizedErrorState("error", "shared_errors.store.estimates_fetch_failed", payload),
        status: "error",
        data: payload,
        en: "Error fetching estimates",
        zh: "获取估算失败",
      },
      {
        state: createLocalizedErrorState("error", "shared_errors.store.estimate_create_failed"),
        status: "error",
        data: undefined,
        en: "Error creating estimate",
        zh: "创建估算失败",
      },
      {
        state: createLocalizedErrorState("error", "shared_errors.store.estimate_delete_failed"),
        status: "error",
        data: undefined,
        en: "Error deleting estimate",
        zh: "删除估算失败",
      },
      {
        state: createLocalizedErrorState("error", "shared_errors.store.instance_fetch_failed"),
        status: "error",
        data: undefined,
        en: "Failed to fetch instance info",
        zh: "获取实例信息失败",
      },
      {
        state: createLocalizedErrorState("user-fetch-error", "shared_errors.store.current_user_fetch_failed"),
        status: "user-fetch-error",
        data: undefined,
        en: "Failed to fetch current user",
        zh: "获取当前用户信息失败",
      },
      {
        state: createLocalizedErrorState("user-update-error", "shared_errors.store.current_user_update_failed"),
        status: "user-update-error",
        data: undefined,
        en: "Failed to update current user",
        zh: "更新当前用户信息失败",
      },
      {
        state: createLocalizedErrorState("user-profile-fetch-error", "shared_errors.store.user_profile_fetch_failed"),
        status: "user-profile-fetch-error",
        data: undefined,
        en: "Failed to fetch user profile",
        zh: "获取个人资料失败",
      },
      {
        state: createLocalizedErrorState("user-profile-update-error", "shared_errors.store.user_profile_update_failed"),
        status: "user-profile-update-error",
        data: undefined,
        en: "Failed to update user profile",
        zh: "更新个人资料失败",
      },
      {
        state: createLocalizedErrorState(
          "user-profile-onboard-finish-error",
          "shared_errors.store.user_onboarding_finish_failed"
        ),
        status: "user-profile-onboard-finish-error",
        data: undefined,
        en: "Failed to finish user onboarding",
        zh: "完成新用户引导失败",
      },
      {
        state: createLocalizedErrorState(
          "user-profile-tour-complete-error",
          "shared_errors.store.user_tour_update_failed"
        ),
        status: "user-profile-tour-complete-error",
        data: undefined,
        en: "Failed to update product tour status",
        zh: "更新产品导览状态失败",
      },
      {
        state: createLocalizedErrorState(
          "user-profile-theme-update-error",
          "shared_errors.store.user_theme_update_failed"
        ),
        status: "user-profile-theme-update-error",
        data: undefined,
        en: "Failed to update user profile theme",
        zh: "更新个人资料主题失败",
      },
      {
        state: createLocalizedErrorState("error", "shared_errors.store.user_settings_fetch_failed"),
        status: "error",
        data: undefined,
        en: "Failed to fetch user settings",
        zh: "获取用户设置失败",
      },
    ];

    for (const item of storeErrors) {
      expect(item.state.status).toBe(item.status);
      expect(item.state.data).toBe(item.data);
      expect(item.state.message).toBe(item.zh);
    }

    await setLanguage("en");
    for (const item of storeErrors) {
      expect(item.state.status).toBe(item.status);
      expect(item.state.data).toBe(item.data);
      expect(item.state.message).toBe(item.en);
    }

    await setLanguage("zh-CN");
    for (const item of storeErrors) {
      expect(item.state.status).toBe(item.status);
      expect(item.state.data).toBe(item.data);
      expect(item.state.message).toBe(item.zh);
    }
  });

  it("renders navigation leave confirmation messages in both en and zh-CN", async () => {
    await initPromise;

    await setLanguage("en");
    expect(translateKey("shared_errors.navigation.unsaved_changes_confirm")).toBe(
      "Are you sure you want to leave? Changes you made may not be saved."
    );
    expect(translateKey("shared_errors.navigation.bulk_selection_leave_confirm")).toBe(
      "Are you sure you want to leave? Your current bulk operation selections will be lost."
    );

    await setLanguage("zh-CN");
    expect(translateKey("shared_errors.navigation.unsaved_changes_confirm")).toBe(
      "您确定要离开吗？您所做的更改可能不会被保存。"
    );
    expect(translateKey("shared_errors.navigation.bulk_selection_leave_confirm")).toBe(
      "您确定要离开吗？您当前的批量操作选择将会丢失。"
    );
  });

  it("executes validateCompanyName and interpolates concrete special characters without raw placeholders", async () => {
    await initPromise;
    const { SPECIAL_CHARACTERS, validateCompanyName } = await importValidationModule();

    expect(validateCompanyName("", false)).toBe(true);
    expect(validateCompanyName("Acme Corp", true)).toBe(true);
    expect(validateCompanyName("星尘科技-2026", true)).toBe(true);

    const requiredKey = validateCompanyName("   ", true) as TTranslationKeys;
    const maxLenKey = validateCompanyName("A".repeat(81), true) as TTranslationKeys;
    const specialKey = validateCompanyName("Acme<Corp>", true) as TTranslationKeys;
    const allowedKey = validateCompanyName("Acme@Corp", true) as TTranslationKeys;
    const alphaKey = validateCompanyName("---___", true) as TTranslationKeys;

    expect(requiredKey).toBe("shared_errors.validation.company_name.required");
    expect(maxLenKey).toBe("shared_errors.validation.company_name.max_length");
    expect(specialKey).toBe("shared_errors.validation.company_name.special_characters");
    expect(allowedKey).toBe("shared_errors.validation.company_name.allowed_characters");
    expect(alphaKey).toBe("shared_errors.validation.company_name.alphanumeric");

    await setLanguage("en");
    expect(translateKey(requiredKey)).toBe("Company name is required");
    expect(translateKey(maxLenKey)).toBe("Company name must be 80 characters or less");
    const enSpecial = translateKey(specialKey, { characters: SPECIAL_CHARACTERS });
    expect(enSpecial).toBe(`Company name cannot contain special characters like ${SPECIAL_CHARACTERS}`);
    expect(enSpecial).toContain(SPECIAL_CHARACTERS);
    expect(enSpecial).not.toContain("{characters}");
    expect(translateKey(allowedKey)).toBe(
      "Company name can only contain letters, numbers, spaces, hyphens, and underscores"
    );
    expect(translateKey(alphaKey)).toBe("Company name must contain at least one letter or number");

    await setLanguage("zh-CN");
    expect(translateKey(requiredKey)).toBe("公司名称为必填项");
    expect(translateKey(maxLenKey)).toBe("公司名称不能超过 80 个字符");
    const zhSpecial = translateKey(specialKey, { characters: SPECIAL_CHARACTERS });
    expect(zhSpecial).toBe(`公司名称不能包含 ${SPECIAL_CHARACTERS} 等特殊字符`);
    expect(zhSpecial).toContain(SPECIAL_CHARACTERS);
    expect(zhSpecial).not.toContain("{characters}");
    expect(translateKey(allowedKey)).toBe("公司名称只能包含字母、数字、空格、连字符和下划线");
    expect(translateKey(alphaKey)).toBe("公司名称必须至少包含一个字母或数字");

    // Verify the existing form checks `validation === true` and does not display raw keys or placeholders
    const setupFormSource = fs.readFileSync(SETUP_FORM_FILE, "utf-8");
    expect(setupFormSource).toContain("validateCompanyName(e.target.value, false)");
    expect(setupFormSource).toContain("validation === true");
  });
});
