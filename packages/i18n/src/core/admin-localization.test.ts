/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SUPPORTED_LANGUAGES } from "../constants/language";
import { NAMESPACES } from "../constants/namespaces";
import { i18nInstance, setLanguage } from "./index";

const LOCALES_DIR = path.resolve(__dirname, "../locales");
const REPO_ROOT = path.resolve(__dirname, "../../../..");
const ADMIN_APP_DIR = path.join(REPO_ROOT, "apps/admin");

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

function loadAdminLocale(locale: "en" | "zh-CN"): Record<string, string> {
  const raw = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, locale, "admin.json"), "utf-8")) as Record<
    string,
    unknown
  >;
  return flattenObject(raw);
}

function extractPlaceholders(value: string): string[] {
  return Array.from(value.matchAll(/\{(\w+)\}/g))
    .map((m) => m[1])
    .toSorted();
}

function walkSourceFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".react-router", "dist", "build", ".turbo"].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkSourceFiles(full, acc);
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.(test|spec|stories)\.(ts|tsx)$/.test(entry.name)) {
      acc.push(full);
    }
  }
  return acc;
}

describe("admin namespace localization & bilingual switching regression", () => {
  const enAdmin = loadAdminLocale("en");
  const zhAdmin = loadAdminLocale("zh-CN");

  it("registers the admin namespace and keeps strictly en and zh-CN supported languages", () => {
    expect(NAMESPACES).toContain("admin");
    expect(SUPPORTED_LANGUAGES.map((l) => l.value)).toEqual(["en", "zh-CN"]);
  });

  it("maintains 100% key and placeholder parity between en/admin.json and zh-CN/admin.json", () => {
    const enKeys = Object.keys(enAdmin).toSorted();
    const zhKeys = Object.keys(zhAdmin).toSorted();
    expect(enKeys.length).toBeGreaterThanOrEqual(200);
    expect(zhKeys).toEqual(enKeys);

    for (const key of enKeys) {
      expect(enAdmin[key].trim(), `en ${key} is empty`).toBeTruthy();
      expect(zhAdmin[key].trim(), `zh-CN ${key} is empty`).toBeTruthy();
      expect(extractPlaceholders(zhAdmin[key]), `placeholder mismatch for ${key}`).toEqual(
        extractPlaceholders(enAdmin[key])
      );
    }
  });

  it("switches core admin portal copy between en and zh-CN at runtime", async () => {
    const sampleExpectations: Array<{ key: string; en: string; zh: string }> = [
      { key: "admin.meta.general_title", en: "General Settings - God Mode", zh: "常规设置 - 管理端" },
      { key: "admin.sidebar.instance_admin", en: "Instance admin", zh: "实例管理" },
      { key: "admin.sidebar.menu.workspace.name", en: "Workspaces", zh: "工作区" },
      { key: "admin.header.authentication", en: "Authentication", zh: "认证" },
      { key: "admin.auth.heading", en: "Manage your Plane instance", zh: "管理您的 Plane 实例" },
      { key: "admin.setup.passwords_mismatch", en: "Passwords don't match", zh: "两次输入的密码不一致" },
      { key: "admin.email.security_none", en: "No email security", zh: "无邮件加密" },
      {
        key: "admin.authentication.provider_enabled",
        en: "{provider} authentication is now active.",
        zh: "{provider} 认证已启用。",
      },
      { key: "admin.workspace.create.organization_size_just_myself", en: "Just myself", zh: "仅我自己" },
      { key: "admin.ai.title", en: "AI features for all your workspaces", zh: "为所有工作区启用 AI 功能" },
      { key: "admin.image.title", en: "Third-party image libraries", zh: "第三方图片库" },
    ];

    await setLanguage("en");
    for (const item of sampleExpectations) {
      expect(i18nInstance.t(item.key as never)).toBe(item.en);
    }

    await setLanguage("zh-CN");
    for (const item of sampleExpectations) {
      expect(i18nInstance.t(item.key as never)).toBe(item.zh);
    }
  });

  it("resolves every t(), i18nInstance.t(), and useDocumentTitle() key used in apps/admin for both en and zh-CN", async () => {
    const adminFiles = walkSourceFiles(ADMIN_APP_DIR);
    const keyRefs: { file: string; key: string }[] = [];
    const seen = new Set<string>();

    const patterns = [
      /(?:^|[^\w.$])t\(\s*["']([a-z][a-z0-9_.-]*)["']\s*(?:,|\))/gm,
      /i18nInstance\.t\(\s*["']([a-z][a-z0-9_.-]*)["']\s*(?:,|\))/gm,
      /useDocumentTitle\(\s*["']([a-z][a-z0-9_.-]*)["']\s*\)/gm,
      /(?:nameKey|descriptionKey|titleKey|prefixKey|linkKey|suffixKey|messageKey):\s*["']([a-z][a-z0-9_.-]*)["']/gm,
      /["'](admin\.[a-z][a-z0-9_.-]*)["']/gm,
    ];

    for (const file of adminFiles) {
      const content = fs.readFileSync(file, "utf-8");
      const rel = path.relative(REPO_ROOT, file);
      for (const pattern of patterns) {
        for (const match of content.matchAll(pattern)) {
          const key = match[1];
          const sig = `${rel}::${key}`;
          if (!seen.has(sig)) {
            seen.add(sig);
            keyRefs.push({ file: rel, key });
          }
        }
      }
    }

    expect(keyRefs.length).toBeGreaterThanOrEqual(250);

    const verifyLocale = (locale: "en" | "zh-CN") => {
      const failures: string[] = [];
      for (const { file, key } of keyRefs) {
        const rendered: unknown = i18nInstance.t(
          key as never,
          {
            provider: "Google",
            email: "admin@example.com",
            field: "Host",
            contact: "administrator",
          } as never
        );
        if (typeof rendered !== "string" || !rendered || rendered === key || rendered.includes("[object Object]")) {
          failures.push(`${locale} ${file} -> ${key} => ${JSON.stringify(rendered)}`);
        }
      }
      expect(failures, `Unresolved admin i18n keys in ${locale}`).toEqual([]);
    };

    await setLanguage("en");
    verifyLocale("en");
    await setLanguage("zh-CN");
    verifyLocale("zh-CN");
  });

  it("maps backend SMTP test email errors to localized diagnostic keys without echoing raw or sensitive details", async () => {
    const helperPath = path.join(ADMIN_APP_DIR, "app/(all)/(dashboard)/email/test-email-error.ts");
    const { resolveTestEmailErrorKey, TEST_EMAIL_FALLBACK_ERROR_KEY } = (await import(helperPath)) as {
      resolveTestEmailErrorKey: (err: unknown) => string;
      TEST_EMAIL_FALLBACK_ERROR_KEY: string;
    };

    const knownBackendErrors: Array<[string, string]> = [
      ["Receiver email is required", "admin.email.test_modal.errors.receiver_email_required"],
      ["Invalid email header.", "admin.email.test_modal.errors.invalid_email_header"],
      ["Invalid credentials provided", "admin.email.test_modal.errors.invalid_credentials"],
      ["Could not connect with the SMTP server.", "admin.email.test_modal.errors.smtp_connect_error"],
      ["From address is invalid.", "admin.email.test_modal.errors.invalid_from_address"],
      ["SMTP server disconnected unexpectedly.", "admin.email.test_modal.errors.smtp_disconnected"],
      ["All recipient addresses were refused.", "admin.email.test_modal.errors.recipients_refused"],
      ["Timeout error while trying to connect to the SMTP server.", "admin.email.test_modal.errors.smtp_timeout"],
      [
        "Network connection error. Please check your internet connection.",
        "admin.email.test_modal.errors.network_error",
      ],
      [
        "Could not send email. Please check your configuration",
        "admin.email.test_modal.errors.send_failed_check_config",
      ],
    ];

    for (const [rawError, expectedKey] of knownBackendErrors) {
      expect(resolveTestEmailErrorKey({ error: rawError })).toBe(expectedKey);
      expect(resolveTestEmailErrorKey({ data: { error: rawError } })).toBe(expectedKey);
      expect(resolveTestEmailErrorKey({ response: { data: { error: `  ${rawError.toUpperCase()}...  ` } } })).toBe(
        expectedKey
      );
    }

    // Unknown or sensitive backend errors must never echo raw text or falsely match unrelated keywords
    const unknownSensitiveErrors = [
      "Internal traceback: password=super-secret-value host=10.0.0.12",
      "Unhandled exception in sender_worker: token=secret-123",
      "Unexpected database timeout on internal replica",
    ];
    for (const unknownError of unknownSensitiveErrors) {
      expect(resolveTestEmailErrorKey({ error: unknownError })).toBe(TEST_EMAIL_FALLBACK_ERROR_KEY);
    }
    expect(resolveTestEmailErrorKey(null)).toBe(TEST_EMAIL_FALLBACK_ERROR_KEY);
    expect(resolveTestEmailErrorKey(undefined)).toBe(TEST_EMAIL_FALLBACK_ERROR_KEY);
    expect(resolveTestEmailErrorKey({})).toBe(TEST_EMAIL_FALLBACK_ERROR_KEY);
    expect(resolveTestEmailErrorKey({ error: "" })).toBe(TEST_EMAIL_FALLBACK_ERROR_KEY);

    // Verify runtime language switching between en and zh-CN for all 10 error keys and safe fallback
    await setLanguage("en");
    for (const [, expectedKey] of knownBackendErrors) {
      const renderedEn = i18nInstance.t(expectedKey as never) as unknown as string;
      expect(renderedEn).not.toBe(expectedKey);
      expect(renderedEn.trim().length).toBeGreaterThan(0);
      expect(renderedEn).not.toMatch(/[\u4e00-\u9fff]/);
    }
    const fallbackEn = i18nInstance.t(TEST_EMAIL_FALLBACK_ERROR_KEY as never) as unknown as string;
    expect(fallbackEn).not.toBe(TEST_EMAIL_FALLBACK_ERROR_KEY);
    expect(fallbackEn).not.toContain("super-secret-value");

    await setLanguage("zh-CN");
    for (const [, expectedKey] of knownBackendErrors) {
      const renderedZh = i18nInstance.t(expectedKey as never) as unknown as string;
      expect(renderedZh).not.toBe(expectedKey);
      expect(renderedZh).toMatch(/[\u4e00-\u9fff]/);
    }
    const fallbackZh = i18nInstance.t(TEST_EMAIL_FALLBACK_ERROR_KEY as never) as unknown as string;
    expect(fallbackZh).toMatch(/[\u4e00-\u9fff]/);
    expect(fallbackZh).not.toContain("super-secret-value");
  });

  it('falls back safely to a localized string key when error is "constructor"', async () => {
    const helperPath = path.join(ADMIN_APP_DIR, "app/(all)/(dashboard)/email/test-email-error.ts");
    const { resolveTestEmailErrorKey, TEST_EMAIL_FALLBACK_ERROR_KEY } = (await import(helperPath)) as {
      resolveTestEmailErrorKey: (err: unknown) => string;
      TEST_EMAIL_FALLBACK_ERROR_KEY: string;
    };

    const resolvedKey = resolveTestEmailErrorKey({ error: "constructor" });
    expect(typeof resolvedKey).toBe("string");
    expect(resolvedKey).toBe(TEST_EMAIL_FALLBACK_ERROR_KEY);

    await setLanguage("en");
    expect(i18nInstance.t(resolvedKey as never)).toBe(enAdmin[TEST_EMAIL_FALLBACK_ERROR_KEY]);

    await setLanguage("zh-CN");
    expect(i18nInstance.t(resolvedKey as never)).toBe(zhAdmin[TEST_EMAIL_FALLBACK_ERROR_KEY]);
  });

  it('falls back safely to a localized string key when error is "__proto__"', async () => {
    const helperPath = path.join(ADMIN_APP_DIR, "app/(all)/(dashboard)/email/test-email-error.ts");
    const { resolveTestEmailErrorKey, TEST_EMAIL_FALLBACK_ERROR_KEY } = (await import(helperPath)) as {
      resolveTestEmailErrorKey: (err: unknown) => string;
      TEST_EMAIL_FALLBACK_ERROR_KEY: string;
    };

    const resolvedKey = resolveTestEmailErrorKey({ error: "__proto__" });
    expect(typeof resolvedKey).toBe("string");
    expect(resolvedKey).toBe(TEST_EMAIL_FALLBACK_ERROR_KEY);

    await setLanguage("en");
    expect(i18nInstance.t(resolvedKey as never)).toBe(enAdmin[TEST_EMAIL_FALLBACK_ERROR_KEY]);

    await setLanguage("zh-CN");
    expect(i18nInstance.t(resolvedKey as never)).toBe(zhAdmin[TEST_EMAIL_FALLBACK_ERROR_KEY]);
  });

  it("uses unified Simplified Chinese terminology for OAuth form labels, descriptions, aria labels, and image settings", async () => {
    await setLanguage("zh-CN");
    expect(i18nInstance.t("admin.authentication.oauth.client_id_label" as never)).toBe("客户端 ID");
    expect(i18nInstance.t("admin.authentication.oauth.client_secret_label" as never)).toBe("客户端密钥");
    expect(i18nInstance.t("admin.authentication.oauth.application_id_label" as never)).toBe("应用 ID");
    expect(i18nInstance.t("admin.authentication.oauth.google.client_id_aria" as never)).toBe(
      "Google OAuth 客户端 ID 文档"
    );
    expect(i18nInstance.t("admin.authentication.oauth.google.client_secret_aria" as never)).toBe(
      "Google OAuth 客户端密钥文档"
    );
    expect(i18nInstance.t("admin.authentication.oauth.github.client_secret_prefix" as never)).toContain("客户端密钥");
    expect(i18nInstance.t("admin.authentication.oauth.gitea.client_secret_prefix" as never)).toContain("客户端密钥");
    expect(i18nInstance.t("admin.authentication.oauth.gitlab.application_id_prefix" as never)).toContain("应用 ID");
    expect(i18nInstance.t("admin.image.update_success" as never)).toBe("图片库设置已更新");

    await setLanguage("en");
    expect(i18nInstance.t("admin.authentication.oauth.client_id_label" as never)).toBe("Client ID");
    expect(i18nInstance.t("admin.authentication.oauth.client_secret_label" as never)).toBe("Client secret");
    expect(i18nInstance.t("admin.authentication.oauth.application_id_label" as never)).toBe("Application ID");
  });

  it("covers workspace validation, OAuth async toasts, auth helpers, header segments, and OAuth method labels in en and zh-CN", async () => {
    const bilingualKeys = [
      // workspace/create/form.tsx
      "admin.workspace.create.organization_size_just_myself",
      "admin.workspace.create.url_taken",
      "admin.workspace.create.url_invalid",
      "admin.workspace.create.required_field",
      "validation.workspace_name.required",
      "validation.slug.allowed_characters",
      // authentication OAuth async toasts
      "admin.common.saving_configuration",
      "admin.common.configuration_saved",
      "admin.common.configuration_saved_success",
      "admin.common.configuration_save_failed",
      "admin.authentication.provider_enabled",
      "admin.authentication.provider_disabled",
      "aria_labels.admin.oauth_configured_message",
      // email-config-form.tsx
      "admin.email.security_none",
      "aria_labels.admin.select_email_security",
      // (home)/auth-helpers.tsx
      "admin.auth.errors.admin_authentication_failed.title",
      "admin.auth.errors.admin_user_deactivated.message",
      "auth.common.password.errors.too_many_wrong",
      "auth.common.forgot_password",
      // components/common/header/core.ts
      "admin.header.general",
      "admin.header.ai",
      "admin.header.email",
      "admin.header.authentication",
      "admin.header.image",
      "admin.header.workspace",
      "admin.header.create",
      // hooks/oauth/core.tsx
      "admin.authentication.methods.unique_codes.name",
      "admin.authentication.methods.unique_codes.description",
      "admin.authentication.methods.passwords.name",
      "admin.authentication.methods.google.description",
    ];

    await setLanguage("en");
    for (const key of bilingualKeys) {
      const rendered = i18nInstance.t(
        key as never,
        {
          provider: "Google",
          contact: "administrator",
          characters: "<>",
        } as never
      ) as unknown as string;
      expect(rendered, `en ${key}`).not.toBe(key);
      expect(rendered.trim().length, `en ${key} empty`).toBeGreaterThan(0);
    }

    await setLanguage("zh-CN");
    for (const key of bilingualKeys) {
      const rendered = i18nInstance.t(
        key as never,
        {
          provider: "Google",
          contact: "管理员",
          characters: "<>",
        } as never
      ) as unknown as string;
      expect(rendered, `zh-CN ${key}`).not.toBe(key);
      expect(rendered, `zh-CN ${key} should contain Chinese`).toMatch(/[\u4e00-\u9fff]/);
    }
  });
});
