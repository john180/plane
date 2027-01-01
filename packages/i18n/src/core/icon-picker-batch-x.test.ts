/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { NAMESPACES } from "../constants/namespaces";
import enIconPicker from "../locales/en/icon-picker.json";
import zhCnIconPicker from "../locales/zh-CN/icon-picker.json";
import { i18nInstance, initPromise, setLanguage } from "./index";

describe("icon-picker bilingual namespace regression (Batch X)", () => {
  beforeAll(async () => {
    await initPromise;
  });

  afterEach(async () => {
    await setLanguage("en");
  });

  it("registers icon-picker in NAMESPACES with 1:1 en/zh-CN parity for all 357 icons", () => {
    expect(NAMESPACES).toContain("icon-picker");

    const enLucideKeys = Object.keys(enIconPicker.icon_picker.lucide).toSorted();
    const zhLucideKeys = Object.keys(zhCnIconPicker.icon_picker.lucide).toSorted();
    const enMaterialKeys = Object.keys(enIconPicker.icon_picker.material).toSorted();
    const zhMaterialKeys = Object.keys(zhCnIconPicker.icon_picker.material).toSorted();

    expect(enLucideKeys).toHaveLength(157);
    expect(zhLucideKeys).toEqual(enLucideKeys);
    expect(enMaterialKeys).toHaveLength(200);
    expect(zhMaterialKeys).toEqual(enMaterialKeys);

    for (const key of enLucideKeys) {
      const enVal = enIconPicker.icon_picker.lucide[key as keyof typeof enIconPicker.icon_picker.lucide];
      const zhVal = zhCnIconPicker.icon_picker.lucide[key as keyof typeof zhCnIconPicker.icon_picker.lucide];
      expect(enVal.trim().length, `en lucide.${key} must be non-empty`).toBeGreaterThan(0);
      expect(zhVal.trim().length, `zh-CN lucide.${key} must be non-empty`).toBeGreaterThan(0);
    }

    for (const key of enMaterialKeys) {
      const enVal = enIconPicker.icon_picker.material[key as keyof typeof enIconPicker.icon_picker.material];
      const zhVal = zhCnIconPicker.icon_picker.material[key as keyof typeof zhCnIconPicker.icon_picker.material];
      expect(enVal.trim().length, `en material.${key} must be non-empty`).toBeGreaterThan(0);
      expect(zhVal.trim().length, `zh-CN material.${key} must be non-empty`).toBeGreaterThan(0);
    }
  });

  it("follows Plane glossary and brand DNT rules in zh-CN", () => {
    expect(zhCnIconPicker.icon_picker.lucide.Epic).toBe("史诗");
    expect(zhCnIconPicker.icon_picker.material.cycle).toBe("周期");
    expect(zhCnIconPicker.icon_picker.lucide.Github).toBe("GitHub");
    expect(zhCnIconPicker.icon_picker.lucide.Gitlab).toBe("GitLab");
    expect(zhCnIconPicker.icon_picker.lucide.Figma).toBe("Figma");
    expect(zhCnIconPicker.icon_picker.material.html).toBe("HTML");
    expect(zhCnIconPicker.icon_picker.material.css).toBe("CSS");
    expect(zhCnIconPicker.icon_picker.material.javascript).toBe("JavaScript");
  });

  it("resolves icon labels dynamically across en and zh-CN", async () => {
    await setLanguage("zh-CN");
    expect(i18nInstance.t("icon_picker.lucide.Epic")).toBe("史诗");
    expect(i18nInstance.t("icon_picker.lucide.Calendar")).toBe("日历");
    expect(i18nInstance.t("icon_picker.material.cycle")).toBe("周期");
    expect(i18nInstance.t("icon_picker.material.view_kanban")).toBe("看板视图");
    expect(i18nInstance.t("icon_picker.material.123")).toBe("数字 123");

    await setLanguage("en");
    expect(i18nInstance.t("icon_picker.lucide.Epic")).toBe("Epic");
    expect(i18nInstance.t("icon_picker.lucide.Calendar")).toBe("Calendar");
    expect(i18nInstance.t("icon_picker.material.cycle")).toBe("Cycle");
    expect(i18nInstance.t("icon_picker.material.view_kanban")).toBe("Kanban view");
    expect(i18nInstance.t("icon_picker.material.123")).toBe("Numbers 123");
  });
});
