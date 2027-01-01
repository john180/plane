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
});
