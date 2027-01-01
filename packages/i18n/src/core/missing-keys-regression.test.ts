/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { i18nInstance, setLanguage } from "./index";

const LOCALES_DIR = path.resolve(__dirname, "../locales");
const REPO_ROOT = path.resolve(__dirname, "../../../..");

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

function loadLocaleFlat(locale: string): Record<string, string> {
  const dir = path.join(LOCALES_DIR, locale);
  const flat: Record<string, string> = {};
  for (const file of fs.readdirSync(dir).toSorted()) {
    if (!file.endsWith(".json")) continue;
    const raw = JSON.parse(fs.readFileSync(path.join(dir, file), "utf-8")) as Record<string, unknown>;
    Object.assign(flat, flattenObject(raw));
  }
  return flat;
}

describe("i18n missing keys & locale parity regression", () => {
  const enFlat = loadLocaleFlat("en");
  const zhFlat = loadLocaleFlat("zh-CN");
  const allLocales = fs
    .readdirSync(LOCALES_DIR)
    .filter((entry) => fs.statSync(path.join(LOCALES_DIR, entry)).isDirectory())
    .toSorted();

  it("includes all 9 previously missing or remapped keys in en and zh-CN", async () => {
    const requiredKeys = [
      "common.activity",
      "common.warning",
      "auth.reset_password.title",
      "auth.reset_password.description",
      "auth.sign_in.header.label",
      "auth.sign_up.header.label",
      "copied_to_clipboard_description",
      "entity.all",
      "issue.add.cycle.success",
    ];

    for (const key of requiredKeys) {
      expect(enFlat[key], `en missing ${key}`).toBeTruthy();
      expect(zhFlat[key], `zh-CN missing ${key}`).toBeTruthy();
    }

    await setLanguage("zh-CN");
    for (const key of requiredKeys) {
      const rendered = i18nInstance.t(key as never);
      expect(rendered, `t("${key}") fell back to raw key`).not.toBe(key);
      expect(rendered, `t("${key}") rendered empty`).toBeTruthy();
    }
    expect(enFlat["entity.all"]).toContain("{entity}");
    expect(zhFlat["entity.all"]).toContain("{entity}");
    expect(enFlat["issue.add.cycle.success"]).toContain("{count, plural,");
    expect(zhFlat["issue.add.cycle.success"]).toContain("{count, plural,");
  });

  it("keeps all 23 locales in 100% key parity with en", () => {
    const enKeys = Object.keys(enFlat).toSorted();
    for (const locale of allLocales) {
      const localeKeys = Object.keys(loadLocaleFlat(locale)).toSorted();
      expect(localeKeys, `key mismatch in locale ${locale}`).toEqual(enKeys);
    }
  });

  it("uses localized translations instead of English fallbacks in bg, ka-ge, nl, sv", () => {
    const sampleKeys = [
      "auth.errors.5000.message",
      "auth.errors.default.message",
      "cycle_delete_modal.title",
      "module_delete_modal.title",
      "page_create_modal.title",
      "workspace_invitation.invited_title",
    ];

    for (const locale of ["bg", "ka-ge", "nl", "sv"]) {
      const locFlat = loadLocaleFlat(locale);
      for (const key of sampleKeys) {
        expect(locFlat[key], `${locale} missing ${key}`).toBeTruthy();
        expect(locFlat[key], `${locale} still has English fallback for ${key}`).not.toBe(enFlat[key]);
      }
    }
  });

  it("preserves dynamic auth.errors.* keys and default fallback entries", async () => {
    const dynamicErrorKeys = [
      "auth.errors.5000.title",
      "auth.errors.5000.message",
      "auth.errors.5017.title",
      "auth.errors.5017.message",
      "auth.errors.5019.message",
      "auth.errors.5066.title",
      "auth.common.password.errors.too_many_wrong",
      "auth.errors.5900.message",
      "auth.errors.contact.administrator",
      "auth.errors.default.title",
      "auth.errors.default.message",
    ];

    for (const key of dynamicErrorKeys) {
      expect(enFlat[key], `en missing ${key}`).toBeTruthy();
      expect(zhFlat[key], `zh-CN missing ${key}`).toBeTruthy();
    }

    // 5066 uses auth.common.password.errors.too_many_wrong for its body message
    expect(enFlat["auth.errors.5066.message"]).toBeUndefined();
    expect(zhFlat["auth.errors.5066.message"]).toBeUndefined();

    await setLanguage("zh-CN");
    for (const key of [
      "auth.errors.5017.title",
      "auth.errors.5017.message",
      "auth.errors.5066.title",
      "auth.common.password.errors.too_many_wrong",
    ]) {
      const rendered = i18nInstance.t(key as never);
      expect(rendered, `t("${key}") fell back to raw key`).not.toBe(key);
      expect(rendered, `t("${key}") rendered empty`).toBeTruthy();
    }
  });

  it("exposes string leaf keys for calendar and gantt layout labels alongside nested subkeys", async () => {
    const layoutLabelKeys = [
      "issue.layouts.list",
      "issue.layouts.kanban",
      "issue.layouts.calendar.label",
      "issue.layouts.spreadsheet",
      "issue.layouts.gantt.label",
      "issue.layouts.calendar.action_failed",
      "issue.layouts.calendar.due_before_start",
      "issue.layouts.gantt.update_dates_error",
    ];

    for (const key of layoutLabelKeys) {
      expect(typeof enFlat[key], `en ${key} should be string`).toBe("string");
      expect(typeof zhFlat[key], `zh-CN ${key} should be string`).toBe("string");
    }

    await setLanguage("zh-CN");
    expect(i18nInstance.t("issue.layouts.calendar.label" as never)).toBe("日历");
    expect(i18nInstance.t("issue.layouts.gantt.label" as never)).toBe("时间线");
  });

  it("resolves every dynamic EAuthenticationErrorCodes entry from authentication.helper.tsx in en and zh-CN", async () => {
    const authHelperPath = path.join(REPO_ROOT, "apps/web/helpers/authentication.helper.tsx");
    const source = fs.readFileSync(authHelperPath, "utf-8");

    const enumMatch = source.match(/export enum EAuthenticationErrorCodes \{([\s\S]*?)\n\}/);
    expect(enumMatch, "failed to locate EAuthenticationErrorCodes enum").toBeTruthy();

    const codes = Array.from(enumMatch![1].matchAll(/=\s*"(\d+)"/g)).map((m) => m[1]);
    expect(codes.length).toBeGreaterThanOrEqual(50);

    // Linked error codes render prefix / link / suffix keys instead of a single .message string
    const linkedCodes = new Set(["5030", "5060", "5180", "5185"]);

    const verifyAuthErrorsForLocale = (locale: "en" | "zh-CN") => {
      for (const code of codes) {
        const titleKey = `auth.errors.${code}.title`;
        const title = i18nInstance.t(titleKey as never);
        expect(typeof title, `${locale} ${titleKey} must resolve to string`).toBe("string");
        expect(title, `${locale} ${titleKey} fell back to raw key`).not.toBe(titleKey);
        expect(title, `${locale} ${titleKey} rendered empty`).toBeTruthy();

        if (linkedCodes.has(code)) {
          for (const part of ["prefix", "link", "suffix"] as const) {
            const partKey = `auth.errors.${code}.message.${part}`;
            const rendered = i18nInstance.t(partKey as never);
            expect(typeof rendered, `${locale} ${partKey} must resolve to string`).toBe("string");
            expect(rendered, `${locale} ${partKey} fell back to raw key`).not.toBe(partKey);
          }
        } else if (code === "5066") {
          const rendered = i18nInstance.t("auth.common.password.errors.too_many_wrong" as never);
          expect(rendered).not.toBe("auth.common.password.errors.too_many_wrong");
          expect(rendered).toBeTruthy();
        } else {
          const msgKey = `auth.errors.${code}.message`;
          const rendered =
            code === "5019"
              ? i18nInstance.t(msgKey as never, { contact: "admin" } as never)
              : i18nInstance.t(msgKey as never);
          expect(typeof rendered, `${locale} ${msgKey} must resolve to string`).toBe("string");
          expect(rendered, `${locale} ${msgKey} fell back to raw key`).not.toBe(msgKey);
          expect(rendered, `${locale} ${msgKey} rendered empty`).toBeTruthy();
        }
      }
    };

    await setLanguage("en");
    verifyAuthErrorsForLocale("en");
    await setLanguage("zh-CN");
    verifyAuthErrorsForLocale("zh-CN");
  });

  it("resolves all layout keys from packages/constants and cycle/module mobile headers as strings", async () => {
    const layoutSource = fs.readFileSync(path.join(REPO_ROOT, "packages/constants/src/issue/layout.ts"), "utf-8");
    const layoutKeys = Array.from(
      layoutSource.matchAll(/(?:i18n_title|i18n_label|titleTranslationKey):\s*"([^"]+)"/g)
    ).map((m) => m[1]);
    expect(layoutKeys.length).toBeGreaterThanOrEqual(10);

    const mobileHeaderFiles = [
      "apps/web/app/(all)/[workspaceSlug]/(projects)/projects/(detail)/[projectId]/cycles/(detail)/mobile-header.tsx",
      "apps/web/app/(all)/[workspaceSlug]/(projects)/projects/(detail)/[projectId]/modules/(detail)/mobile-header.tsx",
    ];
    for (const relPath of mobileHeaderFiles) {
      const content = fs.readFileSync(path.join(REPO_ROOT, relPath), "utf-8");
      for (const m of content.matchAll(/\b(?:label|i18n_label|i18n_title):\s*"(issue\.layouts\.[^"]+)"/g)) {
        layoutKeys.push(m[1]);
      }
      // Ensure raw object keys are never referenced as leaf labels
      expect(content).not.toMatch(/["']issue\.layouts\.(?:calendar|gantt)["']/);
    }

    const verifyLayoutKeysForLocale = (locale: "en" | "zh-CN") => {
      for (const key of layoutKeys) {
        const rendered = i18nInstance.t(key as never);
        expect(typeof rendered, `${locale} ${key} should be string`).toBe("string");
        expect(rendered, `${locale} ${key} fell back to raw key`).not.toBe(key);
        expect(rendered, `${locale} ${key} rendered as object`).not.toContain("[object Object]");
        expect(rendered, `${locale} ${key} rendered empty`).toBeTruthy();
      }
    };

    await setLanguage("en");
    verifyLayoutKeysForLocale("en");
    await setLanguage("zh-CN");
    verifyLayoutKeysForLocale("zh-CN");
  });

  it("resolves all static t() translation keys in reviewed web components and keeps settings/projects free of plane.so", async () => {
    const reviewedComponents = [
      "apps/web/app/(all)/[workspaceSlug]/(settings)/settings/projects/page.tsx",
      "apps/web/components/account/auth-forms/auth-header.tsx",
      "apps/web/components/account/auth-forms/reset-password.tsx",
      "apps/web/components/issues/issue-layouts/kanban/default.tsx",
      "apps/web/components/issues/issue-layouts/kanban/swimlanes.tsx",
      "apps/web/components/issues/issue-layouts/list/default.tsx",
      "apps/web/components/issues/issue-detail-widgets/sub-issues/issues-list/root.tsx",
      "apps/web/components/issues/issue-detail/issue-activity/root.tsx",
      "apps/web/components/modules/links/list-item.tsx",
      "apps/web/components/cycles/transfer-issues.tsx",
      "apps/web/components/cycles/transfer-issues-modal.tsx",
      "apps/web/components/onboarding/steps/role/root.tsx",
      "apps/web/components/onboarding/steps/usecase/root.tsx",
      "apps/web/components/onboarding/steps/workspace/create.tsx",
      "apps/web/components/inbox/content/inbox-issue-header.tsx",
      "apps/web/components/inbox/content/issue-properties.tsx",
    ];

    // Guard against external plane.so link regression in settings/projects
    const projectsSettingsSource = fs.readFileSync(
      path.join(REPO_ROOT, "apps/web/app/(all)/[workspaceSlug]/(settings)/settings/projects/page.tsx"),
      "utf-8"
    );
    expect(projectsSettingsSource).not.toContain("plane.so");

    const discoveredKeys: { file: string; key: string }[] = [];
    for (const relPath of reviewedComponents) {
      const content = fs.readFileSync(path.join(REPO_ROOT, relPath), "utf-8");
      for (const m of content.matchAll(/(?:^|[^\w.])t\(\s*["']([a-z0-9_.-]+)["']\s*(?:,|\))/gm)) {
        discoveredKeys.push({ file: relPath, key: m[1] });
      }
    }
    expect(discoveredKeys.length).toBeGreaterThanOrEqual(30);

    const verifyComponentKeysForLocale = (locale: "en" | "zh-CN") => {
      for (const { file, key } of discoveredKeys) {
        const rendered = i18nInstance.t(key as never, { count: 2, entity: "items", name: "test" } as never);
        expect(typeof rendered, `${locale} ${file} -> ${key} must be string`).toBe("string");
        expect(rendered, `${locale} ${file} -> t("${key}") fell back to raw key`).not.toBe(key);
        expect(rendered, `${locale} ${file} -> t("${key}") rendered object`).not.toContain("[object Object]");
        expect(rendered, `${locale} ${file} -> t("${key}") rendered empty`).toBeTruthy();
      }
    };

    await setLanguage("en");
    verifyComponentKeysForLocale("en");
    await setLanguage("zh-CN");
    verifyComponentKeysForLocale("zh-CN");
  });

  it("resolves every direct t() call across apps/ and packages/ source files to a non-empty string in en and zh-CN", async () => {
    const walkSourceFiles = (dir: string, acc: string[] = []): string[] => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (["node_modules", ".next", "dist", "build", ".turbo"].includes(entry.name)) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walkSourceFiles(full, acc);
        } else if (
          /\.(ts|tsx)$/.test(entry.name) &&
          !/\.(test|spec|stories)\.(ts|tsx)$/.test(entry.name) &&
          !full.includes(path.join("packages", "i18n", "src", "types"))
        ) {
          acc.push(full);
        }
      }
      return acc;
    };

    const sourceFiles = [
      ...walkSourceFiles(path.join(REPO_ROOT, "apps")),
      ...walkSourceFiles(path.join(REPO_ROOT, "packages")),
    ];

    const directCalls: { file: string; key: string }[] = [];
    const seen = new Set<string>();
    for (const file of sourceFiles) {
      const content = fs.readFileSync(file, "utf-8");
      const rel = path.relative(REPO_ROOT, file);
      for (const m of content.matchAll(/(?:^|[^\w.$])t\(\s*["']([a-z][a-z0-9_.-]*)["']\s*(?:,|\))/gm)) {
        const key = m[1];
        const sig = `${rel}::${key}`;
        if (!seen.has(sig)) {
          seen.add(sig);
          directCalls.push({ file: rel, key });
        }
      }
    }

    // Ensure real repository-wide coverage rather than a tiny hardcoded list
    expect(directCalls.length).toBeGreaterThan(500);

    const verifyAllCalls = (locale: "en" | "zh-CN") => {
      const failures: string[] = [];
      for (const { file, key } of directCalls) {
        const rendered: unknown = i18nInstance.t(
          key as never,
          {
            count: 2,
            entity: "items",
            name: "test",
            days: 2,
            contact: "admin",
          } as never
        );
        if (typeof rendered !== "string" || !rendered || rendered === key || rendered.includes("[object Object]")) {
          failures.push(`${locale} ${file} -> t("${key}") => ${JSON.stringify(rendered)}`);
        }
      }
      expect(failures, `Unresolved direct t() calls in ${locale}`).toEqual([]);
    };

    await setLanguage("en");
    verifyAllCalls("en");
    await setLanguage("zh-CN");
    verifyAllCalls("zh-CN");
  });

  it("renders restored view access, delete view, inbox closed tab, and stickies keys in en, zh-CN, and new locales", async () => {
    const restoredKeys = [
      "common.access.label",
      "common.access.public",
      "common.access.private",
      "project_views.delete_view.label",
      "project_views.delete_view.title",
      "project_views.delete_view.content",
      "inbox_issue.empty_state.sidebar_closed_tab.title",
      "inbox_issue.empty_state.sidebar_closed_tab.description",
      "stickies.all",
      "common.layout.label",
    ];

    for (const key of restoredKeys) {
      expect(typeof enFlat[key], `en missing ${key}`).toBe("string");
      expect(typeof zhFlat[key], `zh-CN missing ${key}`).toBe("string");
    }

    for (const locale of ["bg", "ka-ge", "nl", "sv"]) {
      const locFlat = loadLocaleFlat(locale);
      for (const key of restoredKeys) {
        expect(locFlat[key], `${locale} missing ${key}`).toBeTruthy();
        if (locale === "sv" && key === "common.layout.label") continue;
        expect(locFlat[key], `${locale} still English for ${key}`).not.toBe(enFlat[key]);
      }
    }

    await setLanguage("zh-CN");
    for (const key of restoredKeys) {
      const rendered = i18nInstance.t(key as never);
      expect(typeof rendered).toBe("string");
      expect(rendered).not.toBe(key);
      expect(rendered).not.toContain("[object Object]");
      expect(rendered).toBeTruthy();
    }
  });
});
