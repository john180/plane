/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { afterEach, beforeAll, describe, expect, it } from "vitest";
import enFormValidation from "../locales/en/form-validation.json";
import zhCNFormValidation from "../locales/zh-CN/form-validation.json";
import { createDynamicFormError, createFormError, resolveFormErrorMessage } from "./form-errors";
import { i18nInstance, initPromise } from "./instance";
import { setLanguage } from "./set-language";

function collectLeafKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      keys.push(...collectLeafKeys(value as Record<string, unknown>, fullKey));
    } else {
      keys.push(fullKey);
    }
  }
  return keys.toSorted();
}

const translate = (key: string, params?: Record<string, unknown>): string =>
  String(i18nInstance.t(key as never, params as never));

const stubTranslate = (key: string): string => `translated:${key}`;

describe("form-errors helpers (Batch F2)", () => {
  beforeAll(async () => {
    await initPromise;
  });

  afterEach(async () => {
    await setLanguage("en");
  });

  it("resolves createFormError tokens dynamically across en -> zh-CN -> en", async () => {
    const token = createFormError("title_is_required");
    expect(token).toContain("title_is_required");

    await setLanguage("en");
    const enMessage = resolveFormErrorMessage({ type: "required", message: token }, translate);
    expect(enMessage).toBe("Title is required");

    await setLanguage("zh-CN");
    const zhMessage = resolveFormErrorMessage({ type: "required", message: token }, translate);
    expect(zhMessage).toBe("标题为必填项");

    await setLanguage("en");
    const backToEn = resolveFormErrorMessage({ type: "required", message: token }, translate);
    expect(backToEn).toBe("Title is required");
  });

  it("preserves interpolation parameters across live locale switches", async () => {
    const token = createFormError("project_id_max_char", { max: 10 });

    await setLanguage("en");
    const enMessage = resolveFormErrorMessage({ type: "maxLength", message: token }, translate);
    expect(enMessage).toContain("10");
    expect(enMessage).not.toContain("{max}");

    await setLanguage("zh-CN");
    const zhMessage = resolveFormErrorMessage({ type: "maxLength", message: token }, translate);
    expect(zhMessage).toContain("10");
    expect(zhMessage).not.toContain("{max}");
    expect(zhMessage).not.toBe(enMessage);
  });

  it("supports createDynamicFormError for shared validator keys with interpolation", async () => {
    const token = createDynamicFormError("validation.workspace_name.special_characters", {
      characters: "!@#$",
    });

    await setLanguage("en");
    const enMessage = resolveFormErrorMessage({ type: "validate", message: token }, translate);
    expect(enMessage).toContain("!@#$");

    await setLanguage("zh-CN");
    const zhMessage = resolveFormErrorMessage({ type: "validate", message: token }, translate);
    expect(zhMessage).toContain("!@#$");
    expect(zhMessage).not.toBe(enMessage);
  });

  it("returns plain strings untouched without English reverse-lookup (server/user boundary)", async () => {
    await setLanguage("zh-CN");
    // Even if a plain string happens to match an English translation, it must NOT be reverse-looked-up
    expect(resolveFormErrorMessage({ type: "manual", message: "Title is required" }, translate)).toBe(
      "Title is required"
    );
    expect(resolveFormErrorMessage("Backend validation detail: duplicate key", translate)).toBe(
      "Backend validation detail: duplicate key"
    );
  });

  it("handles missing, empty, non-string, and malformed token errors safely", () => {
    expect(resolveFormErrorMessage(undefined, stubTranslate)).toBeUndefined();
    expect(resolveFormErrorMessage(null, stubTranslate)).toBeUndefined();
    expect(resolveFormErrorMessage("", stubTranslate)).toBeUndefined();
    expect(resolveFormErrorMessage({ type: "required", message: "" }, stubTranslate)).toBeUndefined();
    expect(resolveFormErrorMessage({ type: "required", message: 123 }, stubTranslate)).toBeUndefined();
    expect(resolveFormErrorMessage("__plane_i18n_form_error__:", stubTranslate)).toBeUndefined();
    expect(resolveFormErrorMessage("__plane_i18n_form_error__:{invalid-json", stubTranslate)).toBeUndefined();
  });

  it("keeps en and zh-CN form-validation namespace keys in strict parity and non-empty", async () => {
    const enKeys = collectLeafKeys(enFormValidation);
    const zhKeys = collectLeafKeys(zhCNFormValidation);

    expect(enKeys).toEqual(zhKeys);
    expect(enKeys.length).toBeGreaterThan(0);

    await setLanguage("en");
    const enValues = enKeys.map((key) => resolveFormErrorMessage(createDynamicFormError(key), translate));

    await setLanguage("zh-CN");
    const zhValues = enKeys.map((key) => resolveFormErrorMessage(createDynamicFormError(key), translate));

    for (const [index, key] of enKeys.entries()) {
      const enVal = enValues[index];
      const zhVal = zhValues[index];
      expect(enVal).toBeTruthy();
      expect(zhVal).toBeTruthy();
      expect(enVal).not.toBe(key);
      expect(zhVal).not.toBe(key);
      expect(zhVal).not.toBe(enVal);
    }
  });
});
