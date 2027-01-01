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
      /(?:nameKey|descriptionKey):\s*["']([a-z][a-z0-9_.-]*)["']/gm,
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

    expect(keyRefs.length).toBeGreaterThanOrEqual(200);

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
});
