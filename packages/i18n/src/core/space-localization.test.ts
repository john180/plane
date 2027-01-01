/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import fs from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { NAMESPACES } from "../constants/namespaces";
import { i18nInstance, setLanguage } from "./index";

const LOCALES_DIR = path.resolve(__dirname, "../locales");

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

function extractPlaceholders(value: string): string[] {
  return [...value.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((match) => match[1]).toSorted();
}

describe("apps/space i18n localization regression", () => {
  const enSpace = flattenObject(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "en/space.json"), "utf-8")) as Record<string, unknown>
  );
  const zhSpace = flattenObject(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "zh-CN/space.json"), "utf-8")) as Record<string, unknown>
  );

  afterAll(async () => {
    await setLanguage("en");
  });

  it("registers the space namespace with 100% key and placeholder parity between en and zh-CN", () => {
    expect(NAMESPACES).toContain("space");

    const enKeys = Object.keys(enSpace).toSorted();
    const zhKeys = Object.keys(zhSpace).toSorted();
    expect(enKeys.length).toBeGreaterThan(0);
    expect(zhKeys).toEqual(enKeys);

    for (const key of enKeys) {
      expect(enSpace[key], `en/space.json has empty value for ${key}`).toBeTruthy();
      expect(zhSpace[key], `zh-CN/space.json has empty value for ${key}`).toBeTruthy();
      expect(zhSpace[key], `zh-CN/space.json still has English fallback for ${key}`).not.toBe(enSpace[key]);
      expect(extractPlaceholders(zhSpace[key]), `placeholder mismatch for ${key}`).toEqual(
        extractPlaceholders(enSpace[key])
      );
    }
  });

  it("switches space and reused auth/common translations cleanly between en and zh-CN", async () => {
    await setLanguage("en");
    expect(i18nInstance.t("space.error_page.refresh" as never)).toBe("Refresh");
    expect(i18nInstance.t("space.common.sign_in" as never)).toBe("Sign in");
    expect(i18nInstance.t("space.filters.view_all" as never)).toBe("View all");
    expect(i18nInstance.t("space.comments.placeholder" as never)).toBe("Add comment...");
    expect(i18nInstance.t("space.auth.oauth.provider_logo_alt" as never, { provider: "Google" })).toContain("logo");
    expect(i18nInstance.t("space.auth.unique_code.resend_in_short" as never, { seconds: 30 })).toContain("Resend in");

    await setLanguage("zh-CN");
    expect(i18nInstance.t("space.error_page.refresh" as never)).toBe("刷新");
    expect(i18nInstance.t("space.common.sign_in" as never)).toBe("登录");
    expect(i18nInstance.t("space.filters.view_all" as never)).toBe("查看全部");
    expect(i18nInstance.t("space.comments.placeholder" as never)).toBe("添加评论...");
    expect(i18nInstance.t("space.auth.oauth.provider_logo_alt" as never, { provider: "Google" })).toContain("图标");
    expect(i18nInstance.t("space.auth.unique_code.resend_in_short" as never, { seconds: 30 })).toContain("重发");
    expect(i18nInstance.t("space.comments.bot_display_name" as never, { name: "Plane" })).toContain("机器人");

    const reusedKeys = [
      "auth.common.email.label",
      "auth.common.email.errors.invalid",
      "auth.errors.5000.title",
      "auth.errors.default.message",
      "common.filters",
      "common.states",
      "common.priority",
      "sign_out",
      "default_global_view.all_issues",
      "issue.label",
      "copy_link",
    ];
    for (const key of reusedKeys) {
      const rendered = i18nInstance.t(key as never);
      expect(rendered, `t("${key}") fell back to raw key in zh-CN`).not.toBe(key);
      expect(rendered, `t("${key}") rendered empty in zh-CN`).toBeTruthy();
    }
  });
});
