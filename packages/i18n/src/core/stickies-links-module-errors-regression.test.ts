/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { beforeAll, describe, expect, it } from "vitest";
import { NAMESPACES } from "../constants/namespaces";
import enCommon from "../locales/en/common.json";
import enStickiesLinksErrors from "../locales/en/stickies-links-errors.json";
import zhCnCommon from "../locales/zh-CN/common.json";
import zhCnStickies from "../locales/zh-CN/stickies.json";
import zhCnStickiesLinksErrors from "../locales/zh-CN/stickies-links-errors.json";
import { i18nInstance, initPromise, setLanguage } from "./index";

function collectLeafEntries(obj: Record<string, unknown>, prefix = ""): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      Object.assign(result, collectLeafEntries(value as Record<string, unknown>, fullKey));
    } else if (typeof value === "string") {
      result[fullKey] = value;
    }
  }
  return result;
}

describe("stickies-links-errors bilingual regression (Batch N)", () => {
  beforeAll(async () => {
    await initPromise;
  });

  it("registers stickies-links-errors in NAMESPACES with 1:1 en/zh-CN key parity", () => {
    expect(NAMESPACES).toContain("stickies-links-errors");

    const enLeaves = collectLeafEntries(enStickiesLinksErrors as unknown as Record<string, unknown>);
    const zhLeaves = collectLeafEntries(zhCnStickiesLinksErrors as unknown as Record<string, unknown>);

    expect(Object.keys(zhLeaves).toSorted()).toEqual(Object.keys(enLeaves).toSorted());
    for (const [key, value] of Object.entries(zhLeaves)) {
      expect(value.trim().length, `zh-CN key ${key} must be non-empty`).toBeGreaterThan(0);
    }
  });

  it("preserves Sticky brand terminology in zh-CN stickies namespace", () => {
    expect(zhCnStickies.stickies.add).toBe("添加 Sticky");
    expect(JSON.stringify(zhCnStickies)).not.toContain("便签");
  });

  it("switches Stickies placeholder dynamically between en and zh-CN", async () => {
    await setLanguage("zh-CN");
    expect(i18nInstance.t("stickies_links_errors.sticky.placeholder")).toBe("点击此处输入");
    expect(i18nInstance.t("stickies.add")).toBe("添加 Sticky");

    await setLanguage("en");
    expect(i18nInstance.t("stickies_links_errors.sticky.placeholder")).toBe("Click to type here");
    expect(i18nInstance.t("stickies.add")).toBe("Add sticky");

    await setLanguage("zh-CN");
    expect(i18nInstance.t("stickies_links_errors.sticky.placeholder")).toBe("点击此处输入");
  });

  it("distinguishes missing URL required copy from invalid URL format copy across en and zh-CN", async () => {
    expect(enCommon.link.modal.url.required).toBe("URL is required");
    expect(zhCnCommon.link.modal.url.required).toBe("URL 为必填项");
    expect(zhCnCommon.common.url_is_invalid).toBe("URL 无效");

    await setLanguage("zh-CN");
    expect(i18nInstance.t("link.modal.url.required")).toBe("URL 为必填项");
    expect(i18nInstance.t("common.url_is_invalid")).toBe("URL 无效");
    expect(i18nInstance.t("link.modal.url.required")).not.toBe(i18nInstance.t("common.url_is_invalid"));

    await setLanguage("en");
    expect(i18nInstance.t("link.modal.url.required")).toBe("URL is required");
    expect(i18nInstance.t("common.url_is_invalid")).toBe("URL is invalid");
    expect(i18nInstance.t("link.modal.url.required")).not.toBe(i18nInstance.t("common.url_is_invalid"));
  });

  it("resolves module, module link, and quick-add error keys across en and zh-CN", async () => {
    await setLanguage("zh-CN");
    expect(i18nInstance.t("stickies_links_errors.link.duplicate_url")).toBe("此模块中已存在该链接。");
    expect(i18nInstance.t("stickies_links_errors.module.name_already_exists")).toBe("已存在同名模块。");
    expect(i18nInstance.t("stickies_links_errors.module.archived_cannot_update")).toBe("无法更新已归档的模块。");
    expect(i18nInstance.t("stickies_links_errors.module.not_found")).toBe("未找到该模块。");
    expect(i18nInstance.t("stickies_links_errors.module.invalid_date_range")).toBe("开始日期不能晚于目标日期。");
    expect(i18nInstance.t("stickies_links_errors.module.invalid_html")).toBe("描述内容无效。");
    expect(i18nInstance.t("stickies_links_errors.quick_add.create_error")).toBe("无法创建工作项，请重试。");
    expect(i18nInstance.t("stickies_links_errors.quick_add.epic_create_error")).toBe("无法创建史诗，请重试。");
    expect(i18nInstance.t("stickies_links_errors.quick_add.add_existing_error")).toBe("无法添加工作项，请重试。");

    await setLanguage("en");
    expect(i18nInstance.t("stickies_links_errors.link.duplicate_url")).toBe("This URL already exists for this module.");
    expect(i18nInstance.t("stickies_links_errors.module.name_already_exists")).toBe(
      "A module with this name already exists."
    );
    expect(i18nInstance.t("stickies_links_errors.quick_add.create_error")).toBe(
      "Work item could not be created. Please try again."
    );
    expect(i18nInstance.t("stickies_links_errors.quick_add.epic_create_error")).toBe(
      "Epic could not be created. Please try again."
    );
    expect(i18nInstance.t("stickies_links_errors.quick_add.add_existing_error")).toBe(
      "Work items could not be added. Please try again."
    );
  });

  it("resolves close dismissLabel for Space AuthBanner across en and zh-CN", async () => {
    await setLanguage("zh-CN");
    expect(i18nInstance.t("close")).toBe("关闭");

    await setLanguage("en");
    expect(i18nInstance.t("close")).toBe("Close");
  });
});
