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

function extractPlaceholders(value: string): string[] {
  return Array.from(value.matchAll(/\{([a-zA-Z0-9_]+)\}/g))
    .map((m) => m[1])
    .toSorted();
}

describe("Batch G (web-shell) localization & Power K bilingual search regression", () => {
  const enWebShell = flattenObject(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "en/web-shell.json"), "utf-8")) as Record<string, unknown>
  );
  const zhWebShell = flattenObject(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "zh-CN/web-shell.json"), "utf-8")) as Record<string, unknown>
  );

  it("maintains 100% key and placeholder parity in en and zh-CN web-shell namespace", () => {
    const enKeys = Object.keys(enWebShell).toSorted();
    const zhKeys = Object.keys(zhWebShell).toSorted();

    expect(enKeys.length).toBeGreaterThanOrEqual(150);
    expect(zhKeys).toEqual(enKeys);

    for (const key of enKeys) {
      expect(key.startsWith("web_shell."), `Unexpected top-level key prefix: ${key}`).toBe(true);
      expect(enWebShell[key].trim(), `Empty en value for ${key}`).toBeTruthy();
      expect(zhWebShell[key].trim(), `Empty zh-CN value for ${key}`).toBeTruthy();
      expect(extractPlaceholders(zhWebShell[key]), `Placeholder mismatch for ${key}`).toEqual(
        extractPlaceholders(enWebShell[key])
      );
    }
  });

  it("follows Plane zh-CN DNT and glossary terminology rules", () => {
    // Stickies must remain in Latin
    expect(zhWebShell["web_shell.stickies.title"]).toBe("Stickies");
    for (const [key, value] of Object.entries(zhWebShell)) {
      expect(value, `Forbidden Sticky translation in ${key}`).not.toMatch(/便签|便利贴|贴纸/);
      expect(value, `Forbidden PI Chat wording in ${key}`).not.toMatch(/PI Chat|AI 聊天/i);
    }

    // Plane AI branding
    expect(zhWebShell["web_shell.pages.ai.ask_plane_ai"]).toContain("Plane AI");
    expect(zhWebShell["web_shell.pages.ai.plane_ai_writing"]).toContain("Plane AI");

    // Core feature nouns
    expect(zhWebShell["web_shell.power_k.empty.no_cycles"]).toContain("周期");
    expect(zhWebShell["web_shell.power_k.empty.no_modules"]).toContain("模块");
    expect(zhWebShell["web_shell.power_k.errors.epic_update_failed"]).toContain("史诗");
    expect(zhWebShell["web_shell.app.project_pages_title"]).toContain("页面");

    // Keyboard shortcut label preservation
    expect(zhWebShell["web_shell.power_k.clear_context_shortcut"]).toContain("Backspace");
  });

  it("switches dynamically between zh-CN and en for web-shell titles, pages, navigation, and interpolated templates", async () => {
    await setLanguage("zh-CN");
    expect(i18nInstance.t("web_shell.app.not_found_title")).toBe("404 - 页面未找到");
    expect(i18nInstance.t("web_shell.pages.header.connection_lost")).toBe("连接已断开");
    expect(i18nInstance.t("web_shell.navigation.app_rail.dock")).toBe("固定应用栏");
    expect(i18nInstance.t("web_shell.pages.ai.ask_plane_ai")).toBe("询问 Plane AI");

    const zhProjectTitle = i18nInstance.t("web_shell.app.project_pages_title", { project: "Core" });
    expect(zhProjectTitle).toContain("页面");
    expect(zhProjectTitle).not.toBe("web_shell.app.project_pages_title");

    const zhDeletedBy = i18nInstance.t("web_shell.pages.realtime.deleted_by", { user: "Alice" });
    expect(zhDeletedBy).toContain("删除");
    expect(zhDeletedBy).not.toBe("web_shell.pages.realtime.deleted_by");

    expect(i18nInstance.t("web_shell.power_k.search_results_in_workspace", { query: "roadmap" })).toContain("工作区");
    expect(i18nInstance.t("web_shell.power_k.search_results_in_project", { query: "roadmap" })).toContain("项目");
    expect(i18nInstance.t("web_shell.image_picker.cover_image_indexed", { index: 3 })).toContain("封面图片");

    await setLanguage("en");
    expect(i18nInstance.t("web_shell.app.not_found_title")).toBe("404 - Page Not Found");
    expect(i18nInstance.t("web_shell.pages.header.connection_lost")).toBe("Connection lost");
    expect(i18nInstance.t("web_shell.navigation.app_rail.dock")).toBe("Dock app rail");
    expect(i18nInstance.t("web_shell.pages.ai.ask_plane_ai")).toBe("Ask Plane AI");
    expect(i18nInstance.t("web_shell.app.project_pages_title", { project: "Core" })).toContain("Pages");
    expect(i18nInstance.t("web_shell.pages.realtime.deleted_by", { user: "Alice" })).toContain("Page deleted by");
  });

  it("supports Power K bilingual English and Chinese search keywords without altering shortcut bindings", async () => {
    await setLanguage("zh-CN");

    const commandKeys = [
      "power_k.preferences_actions.update_theme",
      "power_k.contextual_actions.page.lock",
      "power_k.contextual_actions.cycle.copy_url",
      "power_k.contextual_actions.work_item.change_state",
    ] as const;

    for (const key of commandKeys) {
      const zhTitle = i18nInstance.t(key, { lng: "zh-CN" });
      const enTitle = i18nInstance.t(key, { lng: "en" });
      expect(zhTitle, `zh-CN missing ${key}`).toBeTruthy();
      expect(enTitle, `en missing ${key}`).toBeTruthy();
      expect(zhTitle).not.toBe(key);
      expect(enTitle).not.toBe(key);
      expect(zhTitle, `Expected distinct zh-CN and en titles for ${key}`).not.toBe(enTitle);
    }

    const wrapperSource = fs.readFileSync(
      path.join(REPO_ROOT, "apps/web/components/power-k/ui/modal/wrapper.tsx"),
      "utf-8"
    );
    const commandItemSource = fs.readFileSync(
      path.join(REPO_ROOT, "apps/web/components/power-k/ui/modal/command-item.tsx"),
      "utf-8"
    );
    const rendererSource = fs.readFileSync(
      path.join(REPO_ROOT, "apps/web/components/power-k/ui/renderer/command.tsx"),
      "utf-8"
    );

    expect(wrapperSource).toContain("filterPowerKCommand");
    expect(wrapperSource).toContain("keywords?.some");
    expect(commandItemSource).toContain("keywords={keywords}");
    expect(rendererSource).toContain("getPowerKCommandKeywords");
    expect(rendererSource).toContain('lng: "en"');
    expect(rendererSource).toContain("keySequence={command.keySequence}");
    expect(rendererSource).toContain("shortcut={command.shortcut || command.modifierShortcut}");
  });

  it("resolves all THEME_OPTIONS i18n_label keys in both en and zh-CN for Power K themes menu", async () => {
    const themesSource = fs.readFileSync(path.join(REPO_ROOT, "packages/constants/src/themes.ts"), "utf-8");
    const themeLabels = Array.from(themesSource.matchAll(/i18n_label:\s*"([^"]+)"/g)).map((m) => m[1]);
    expect(themeLabels).toEqual(["system_preference", "light", "dark", "light_contrast", "dark_contrast", "custom"]);

    for (const key of themeLabels) {
      const enVal = i18nInstance.t(key, { lng: "en" });
      const zhVal = i18nInstance.t(key, { lng: "zh-CN" });
      expect(enVal, `en missing theme key ${key}`).toBeTruthy();
      expect(zhVal, `zh-CN missing theme key ${key}`).toBeTruthy();
      expect(enVal).not.toBe(key);
      expect(zhVal).not.toBe(key);
      expect(zhVal).not.toBe(enVal);
    }

    const themesMenuSource = fs.readFileSync(
      path.join(REPO_ROOT, "apps/web/components/power-k/ui/pages/preferences/themes-menu.tsx"),
      "utf-8"
    );
    expect(themesMenuSource).toContain("t(theme.i18n_label)");
    expect(themesMenuSource).toContain("getPowerKCommandKeywords");
  });

  it("localizes ExportPageModal titles, options, page formats, and content selections properly", async () => {
    const modalSource = fs.readFileSync(
      path.join(REPO_ROOT, "apps/web/components/pages/modals/export-page-modal.tsx"),
      "utf-8"
    );

    // Must not reference non-existent legacy keys
    expect(modalSource).not.toMatch(/["']export\.(content|page_formats)\./);
    // Must render localized option text in both dropdown options and selected trigger
    expect(modalSource).toContain("getOptionLabel={getOptionText}");
    expect(modalSource).toContain("{getOptionText(selected)}");

    const exportKeys = [
      "page_export.title",
      "page_export.fields.export_format",
      "page_export.fields.include_content",
      "page_export.fields.page_format",
      "page_export.exporting",
      "page_export.toasts.success",
      "page_export.toasts.error",
      "export",
      "web_shell.pages.export.pdf",
      "web_shell.pages.export.markdown",
      "web_shell.pages.export.page_formats.letter",
      "web_shell.pages.export.page_formats.legal",
      "web_shell.pages.export.page_formats.tabloid",
      "web_shell.pages.export.content.everything",
      "web_shell.pages.export.content.no_images",
    ] as const;

    for (const key of exportKeys) {
      const enVal = i18nInstance.t(key, { lng: "en" });
      const zhVal = i18nInstance.t(key, { lng: "zh-CN" });
      expect(enVal, `en missing ${key}`).toBeTruthy();
      expect(zhVal, `zh-CN missing ${key}`).toBeTruthy();
      expect(enVal).not.toBe(key);
      expect(zhVal).not.toBe(key);
    }

    // Preserve PDF / Markdown and paper size identifiers
    expect(i18nInstance.t("web_shell.pages.export.pdf", { lng: "zh-CN" })).toBe("PDF");
    expect(i18nInstance.t("web_shell.pages.export.markdown", { lng: "zh-CN" })).toBe("Markdown");
    expect(i18nInstance.t("web_shell.pages.export.page_formats.letter", { lng: "zh-CN" })).toContain("Letter");
    expect(i18nInstance.t("web_shell.pages.export.page_formats.legal", { lng: "zh-CN" })).toContain("Legal");
    expect(i18nInstance.t("web_shell.pages.export.page_formats.tabloid", { lng: "zh-CN" })).toContain("Tabloid");
    expect(i18nInstance.t("web_shell.pages.export.content.everything", { lng: "zh-CN" })).toBe("全部内容");
    expect(i18nInstance.t("web_shell.pages.export.content.no_images", { lng: "zh-CN" })).toBe("不含图片");
  });

  it("does not expose raw backend API error strings directly in Batch G user-facing toasts", () => {
    const checkedFiles = [
      "apps/web/components/home/widgets/links/use-links.tsx",
      "apps/web/app/(all)/[workspaceSlug]/(projects)/projects/(detail)/[projectId]/pages/(list)/header.tsx",
      "apps/web/components/pages/pages-list-main-content.tsx",
      "apps/web/components/core/image-picker-popover.tsx",
      "apps/web/components/core/modals/gpt-assistant-popover.tsx",
      "apps/web/components/stickies/sticky/use-operations.tsx",
      "apps/web/hooks/use-realtime-page-events.tsx",
    ];

    for (const relPath of checkedFiles) {
      const source = fs.readFileSync(path.join(REPO_ROOT, relPath), "utf-8");
      expect(source, `Raw API error passthrough in ${relPath}`).not.toMatch(
        /message:\s*(err|error)\?\.(data\?\.error|error)\s*(\?\?|\|\|)/
      );
      expect(source, `Raw realtime error_message passthrough in ${relPath}`).not.toMatch(
        /data\.error_message\s*(\|\||\?\?)/
      );
    }

    expect(i18nInstance.t("web_shell.pages.realtime.page_locked_error", { lng: "zh-CN" })).toContain("锁定");
    expect(i18nInstance.t("web_shell.pages.realtime.page_archived_error", { lng: "zh-CN" })).toContain("归档");
  });
});
