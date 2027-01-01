/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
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

function extractPlaceholders(template: string): string[] {
  const matches = template.match(/\{[a-zA-Z0-9_]+\}/g) ?? [];
  return [...new Set(matches)].toSorted();
}

describe("Batch Y: punctuation interpolation & API token / webhook secret key copy regression", () => {
  const enUiCopy = flattenObject(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "en/ui-copy.json"), "utf-8")) as Record<string, unknown>
  );
  const zhUiCopy = flattenObject(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "zh-CN/ui-copy.json"), "utf-8")) as Record<string, unknown>
  );

  it("registers the dedicated ui-copy namespace with strict en and zh-CN key and placeholder parity", () => {
    expect(NAMESPACES).toContain("ui-copy");

    const enKeys = Object.keys(enUiCopy).toSorted();
    const zhKeys = Object.keys(zhUiCopy).toSorted();
    expect(zhKeys).toEqual(enKeys);
    expect(enKeys.length).toBeGreaterThan(0);

    for (const key of enKeys) {
      expect(zhUiCopy[key].trim().length, `zh-CN value empty for ${key}`).toBeGreaterThan(0);
      expect(extractPlaceholders(zhUiCopy[key]), `placeholder mismatch for ${key}`).toEqual(
        extractPlaceholders(enUiCopy[key])
      );
    }
  });

  it("preserves special characters in chip and label copy across en and zh-CN", async () => {
    const specialLabels = [
      'P0: "Urgent" <prod>',
      "Backend (v2.0) / API's",
      "发布检查（中文括号）：🚀",
      "Raw {placeholder} & %s",
    ];

    await setLanguage("en");
    for (const label of specialLabels) {
      expect(i18nInstance.t("ui_copy.aria.remove_item", { label })).toBe(`Remove: ${label}`);
    }
    const enSummary = specialLabels.slice(0, 2).join(i18nInstance.t("ui_copy.list_separator"));
    expect(i18nInstance.t("ui_copy.labels.summary", { labels: enSummary })).toBe(
      `Labels: ${specialLabels[0]}, ${specialLabels[1]}`
    );

    await setLanguage("zh-CN");
    for (const label of specialLabels) {
      expect(i18nInstance.t("ui_copy.aria.remove_item", { label })).toBe(`移除：${label}`);
    }
    const zhSummary = specialLabels.slice(0, 2).join(i18nInstance.t("ui_copy.list_separator"));
    expect(i18nInstance.t("ui_copy.labels.summary", { labels: zhSummary })).toBe(
      `标签：${specialLabels[0]}、${specialLabels[1]}`
    );

    // Switch back to en to verify round-trip responsiveness
    await setLanguage("en");
    expect(i18nInstance.t("ui_copy.aria.remove_item", { label: specialLabels[2] })).toBe(`Remove: ${specialLabels[2]}`);
  });

  it("formats screen-reader accessible names and interpolated metadata in en and zh-CN", async () => {
    await setLanguage("en");
    expect(i18nInstance.t("ui_copy.emoji_reaction.aria_label", { emoji: "👍" })).toBe("Add reaction: 👍");
    expect(i18nInstance.t("ui_copy.emoji_reaction.aria_label_with_count", { emoji: "🎉", count: 3 })).toBe(
      "Add reaction: 🎉 (3)"
    );
    expect(i18nInstance.t("ui_copy.cycles.in_your_timezone_range", { range: "Jan 1 - Jan 14" })).toBe(
      "In your timezone: Jan 1 - Jan 14"
    );
    expect(i18nInstance.t("ui_copy.cycles.date_range_placeholder")).toBe("Start date - End date");
    expect(i18nInstance.t("ui_copy.project_card.members_count", { count: 12 })).toBe("Members: 12");
    expect(i18nInstance.t("ui_copy.instance.version_label", { version: "v1.5.2" })).toBe("Version: v1.5.2");
    expect(i18nInstance.t("toast.success")).toBe("Success!");
    expect(i18nInstance.t("toast.error")).toBe("Error!");

    await setLanguage("zh-CN");
    expect(i18nInstance.t("ui_copy.emoji_reaction.aria_label", { emoji: "👍" })).toBe("添加表情回应：👍");
    expect(i18nInstance.t("ui_copy.emoji_reaction.aria_label_with_count", { emoji: "🎉", count: 3 })).toBe(
      "添加表情回应：🎉（3）"
    );
    expect(i18nInstance.t("ui_copy.cycles.in_your_timezone_range", { range: "1月1日 - 1月14日" })).toBe(
      "在您的时区：1月1日 - 1月14日"
    );
    expect(i18nInstance.t("ui_copy.cycles.date_range_placeholder")).toBe("开始日期 - 结束日期");
    expect(i18nInstance.t("ui_copy.project_card.members_count", { count: 12 })).toBe("成员：12");
    expect(i18nInstance.t("ui_copy.instance.version_label", { version: "v1.5.2" })).toBe("版本：v1.5.2");
    expect(i18nInstance.t("toast.success")).toBe("成功！");
    expect(i18nInstance.t("toast.error")).toBe("错误！");
  });

  it("distinguishes API token and webhook secret key modals, removes Plane Pages advice, and avoids unconditional download claims", async () => {
    await setLanguage("en");
    const enTokenTitle = i18nInstance.t("ui_copy.api_token.generated.title");
    const enTokenDesc = i18nInstance.t("ui_copy.api_token.generated.description");
    const enTokenCopy = i18nInstance.t("ui_copy.api_token.generated.copy_action");
    const enTokenCopied = i18nInstance.t("ui_copy.api_token.generated.copied_message");

    const enWebhookTitle = i18nInstance.t("ui_copy.webhook_secret_key.generated.title");
    const enWebhookDesc = i18nInstance.t("ui_copy.webhook_secret_key.generated.description");
    const enWebhookSigningDesc = i18nInstance.t("ui_copy.webhook_secret_key.signing_description");
    const enWebhookCopy = i18nInstance.t("ui_copy.webhook_secret_key.copy_action");

    expect(enTokenTitle).toContain("API token");
    expect(enTokenDesc).toContain("API token");
    expect(enTokenDesc).toContain("authentication");
    expect(enTokenDesc).toContain("CSV");
    expect(enTokenDesc).not.toContain("Plane Pages");
    expect(enTokenDesc).not.toContain("has been downloaded");
    expect(enTokenCopy).toBe("Copy API token");
    expect(enTokenCopied).toContain("API token");

    expect(enWebhookTitle).toContain("Webhook secret key");
    expect(enWebhookDesc).toContain("webhook secret key");
    expect(enWebhookDesc).toContain("signature");
    expect(enWebhookDesc).toContain("CSV");
    expect(enWebhookDesc).not.toContain("Plane Pages");
    expect(enWebhookDesc).not.toContain("has been downloaded");
    expect(enWebhookSigningDesc).toContain("sign");
    expect(enWebhookSigningDesc).not.toContain("sign-in");
    expect(enWebhookSigningDesc).not.toContain("token");
    expect(enWebhookCopy).toBe("Copy webhook secret key");

    await setLanguage("zh-CN");
    const zhTokenTitle = i18nInstance.t("ui_copy.api_token.generated.title");
    const zhTokenDesc = i18nInstance.t("ui_copy.api_token.generated.description");
    const zhTokenCopy = i18nInstance.t("ui_copy.api_token.generated.copy_action");
    const zhTokenCopied = i18nInstance.t("ui_copy.api_token.generated.copied_message");

    const zhWebhookTitle = i18nInstance.t("ui_copy.webhook_secret_key.generated.title");
    const zhWebhookDesc = i18nInstance.t("ui_copy.webhook_secret_key.generated.description");
    const zhWebhookSigningDesc = i18nInstance.t("ui_copy.webhook_secret_key.signing_description");
    const zhWebhookCopy = i18nInstance.t("ui_copy.webhook_secret_key.copy_action");

    expect(zhTokenTitle).toContain("API 令牌");
    expect(zhTokenDesc).toContain("API 令牌");
    expect(zhTokenDesc).toContain("鉴权");
    expect(zhTokenDesc).toContain("CSV");
    expect(zhTokenDesc).toContain("关闭此弹窗后将无法再次查看");
    expect(zhTokenDesc).toContain("已尝试");
    expect(zhTokenDesc).not.toContain("Plane Pages");
    expect(zhTokenDesc).not.toContain("文件已下载");
    expect(zhTokenCopy).toBe("复制 API 令牌");
    expect(zhTokenCopied).toContain("API 令牌");

    expect(zhWebhookTitle).toContain("Webhook 密钥");
    expect(zhWebhookDesc).toContain("Webhook 密钥");
    expect(zhWebhookDesc).toContain("签名");
    expect(zhWebhookDesc).toContain("CSV");
    expect(zhWebhookDesc).toContain("关闭此弹窗后将无法再次查看");
    expect(zhWebhookDesc).toContain("已尝试");
    expect(zhWebhookDesc).not.toContain("Plane Pages");
    expect(zhWebhookDesc).not.toContain("文件已下载");
    expect(zhWebhookDesc).not.toContain("API 令牌");
    expect(zhWebhookSigningDesc).toContain("签名");
    expect(zhWebhookSigningDesc).not.toContain("登录");
    expect(zhWebhookSigningDesc).not.toContain("令牌");
    expect(zhWebhookCopy).toBe("复制 Webhook 密钥");

    // Reset language to default en
    await setLanguage("en");
  });

  it("removes obsolete workspace-settings keys in both en and zh-CN so misleading copy cannot be reused", () => {
    const enWorkspaceSettings = flattenObject(
      JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "en/workspace-settings.json"), "utf-8")) as Record<
        string,
        unknown
      >
    );
    const zhWorkspaceSettings = flattenObject(
      JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "zh-CN/workspace-settings.json"), "utf-8")) as Record<
        string,
        unknown
      >
    );

    const removedObsoleteKeys = [
      "workspace_settings.key_created",
      "workspace_settings.copy_key",
      "workspace_settings.token_copied",
      "workspace_settings.settings.webhooks.secret_key.title",
      "workspace_settings.settings.webhooks.secret_key.message",
      "workspace_settings.settings.webhooks.toasts.secret_key_copied.message",
      "workspace_settings.settings.webhooks.toasts.secret_key_not_copied.message",
      "api_token.modal.copy_secret_key",
    ];

    for (const obsoleteKey of removedObsoleteKeys) {
      expect(enWorkspaceSettings[obsoleteKey], `en still has obsolete key ${obsoleteKey}`).toBeUndefined();
      expect(zhWorkspaceSettings[obsoleteKey], `zh-CN still has obsolete key ${obsoleteKey}`).toBeUndefined();
    }
  });
});
