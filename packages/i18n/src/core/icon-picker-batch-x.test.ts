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

    const enLucideAliasKeys = Object.keys(enIconPicker.icon_picker.aliases.lucide).toSorted();
    const zhLucideAliasKeys = Object.keys(zhCnIconPicker.icon_picker.aliases.lucide).toSorted();
    const enMaterialAliasKeys = Object.keys(enIconPicker.icon_picker.aliases.material).toSorted();
    const zhMaterialAliasKeys = Object.keys(zhCnIconPicker.icon_picker.aliases.material).toSorted();

    expect(zhLucideAliasKeys).toEqual(enLucideAliasKeys);
    expect(zhMaterialAliasKeys).toEqual(enMaterialAliasKeys);

    for (const key of enLucideAliasKeys) {
      const enVal =
        enIconPicker.icon_picker.aliases.lucide[key as keyof typeof enIconPicker.icon_picker.aliases.lucide];
      const zhVal =
        zhCnIconPicker.icon_picker.aliases.lucide[key as keyof typeof zhCnIconPicker.icon_picker.aliases.lucide];
      expect(enVal.trim().length, `en aliases.lucide.${key} must be non-empty`).toBeGreaterThan(0);
      expect(zhVal.trim().length, `zh-CN aliases.lucide.${key} must be non-empty`).toBeGreaterThan(0);
    }

    for (const key of enMaterialAliasKeys) {
      const enVal =
        enIconPicker.icon_picker.aliases.material[key as keyof typeof enIconPicker.icon_picker.aliases.material];
      const zhVal =
        zhCnIconPicker.icon_picker.aliases.material[key as keyof typeof zhCnIconPicker.icon_picker.aliases.material];
      expect(enVal.trim().length, `en aliases.material.${key} must be non-empty`).toBeGreaterThan(0);
      expect(zhVal.trim().length, `zh-CN aliases.material.${key} must be non-empty`).toBeGreaterThan(0);
    }
  });

  it("follows Plane glossary, brand DNT, and clean single accessible name rules in zh-CN", () => {
    expect(zhCnIconPicker.icon_picker.lucide.Epic).toBe("史诗");
    expect(zhCnIconPicker.icon_picker.material.cycle).toBe("周期");
    expect(zhCnIconPicker.icon_picker.lucide.Home).toBe("首页");
    expect(zhCnIconPicker.icon_picker.material.home).toBe("首页");
    expect(zhCnIconPicker.icon_picker.aliases.lucide.Home).toContain("主页");
    expect(zhCnIconPicker.icon_picker.aliases.material.home).toContain("主页");
    expect(zhCnIconPicker.icon_picker.lucide.Eye).toBe("查看");
    expect(zhCnIconPicker.icon_picker.lucide.EyeOff).toBe("隐藏");
    expect(zhCnIconPicker.icon_picker.lucide.Key).toBe("密钥");
    expect(zhCnIconPicker.icon_picker.material.key).toBe("密钥");
    expect(zhCnIconPicker.icon_picker.lucide.LifeBuoy).toBe("救生圈");
    expect(zhCnIconPicker.icon_picker.material.public).toBe("公开");
    expect(zhCnIconPicker.icon_picker.material.output).toBe("输出");
    expect(zhCnIconPicker.icon_picker.lucide.Heart).toBe("收藏");
    expect(zhCnIconPicker.icon_picker.material.favorite).toBe("收藏");
    expect(zhCnIconPicker.icon_picker.lucide.Command).toBe("命令键");
    expect(zhCnIconPicker.icon_picker.material.keyboard_command_key).toBe("命令键");
    expect(zhCnIconPicker.icon_picker.lucide.Airplay).toBe("AirPlay");
    expect(zhCnIconPicker.icon_picker.lucide.Cpu).toBe("CPU");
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
