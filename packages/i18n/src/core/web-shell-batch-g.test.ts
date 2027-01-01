/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { i18nInstance, initPromise, setLanguage } from "./index";

vi.mock("@plane/blocks/icons", () => ({
  MonospaceIcon: () => null,
  SansSerifIcon: () => null,
  SerifIcon: () => null,
}));

const LOCALES_DIR = path.resolve(__dirname, "../locales");
const REPO_ROOT = path.resolve(__dirname, "../../../..");

type TThemeOption = {
  key: string;
  value: string;
  i18n_label: string;
};

type TEditorToolbarMenuItem = {
  itemKey: string;
  renderKey: string;
  name: string;
  shortcut?: string[];
  editors: string[];
  extraProps?: Record<string, unknown>;
};

type TEditorColorItem = {
  key: string;
  label: string;
  textColor: string;
  backgroundColor: string;
};

type TEditorFontStyleItem = {
  key: string;
  label: string;
};

type TEditorConstantsModule = {
  TYPOGRAPHY_ITEMS: TEditorToolbarMenuItem[];
  TOOLBAR_ITEMS: Record<string, Record<string, TEditorToolbarMenuItem[]>>;
  COLORS_LIST: TEditorColorItem[];
  EDITOR_FONT_STYLES: TEditorFontStyleItem[];
};

type TToolbarI18nModule = {
  EDITOR_TOOLBAR_ITEM_I18N_KEYS: Record<string, string>;
  EDITOR_COLOR_I18N_KEYS: Record<string, string>;
  getEditorToolbarItemLabel: (item: { renderKey: string; name: string }, t: (key: string) => string) => string;
  getEditorColorLabel: (color: { key: string; label: string }, t: (key: string) => string) => string;
};

type TBilingualSearchModule = {
  filterPowerKCommand: (i18nValue: string, search: string, keywords?: string[]) => number;
  getPowerKCommandKeywords: (
    i18nTitle: string,
    translatedTitle: string,
    extraKeywords?: string[],
    translate?: (key: string, options?: { lng?: string }) => string
  ) => string[];
};

type TAppMetadataModule = {
  registerPageHeadTitle: (
    id: symbol,
    title: string | undefined,
    doc: { title: string },
    t: (key: string) => string
  ) => void;
  resetActivePageHeadRegistry: () => void;
  syncDefaultAppMetadata: (
    doc: {
      title: string;
      querySelector: (selector: string) => { setAttribute: (name: string, value: string) => void } | null;
    },
    t: (key: string) => string,
    options?: { updateTitleWhenNoPageHead?: boolean }
  ) => void;
  unregisterPageHeadTitle: (id: symbol, doc: { title: string }, t: (key: string) => string) => void;
};

type TLocalizedErrorModule = {
  getRealtimePageErrorMessage: (errorCode: string | undefined, t: (key: string) => string) => string;
  getGptAssistantErrorMessage: (err: unknown, t: (key: string) => string) => string;
};

async function importRepoModule<T>(relPath: string): Promise<T> {
  return (await import(pathToFileURL(path.join(REPO_ROOT, relPath)).href)) as T;
}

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

describe("Batch G (web-shell) localization & behavioral regression", () => {
  let themeOptions: TThemeOption[];
  let editorConstants: TEditorConstantsModule;
  let toolbarI18n: TToolbarI18nModule;
  let bilingualSearch: TBilingualSearchModule;
  let appMetadata: TAppMetadataModule;
  let localizedError: TLocalizedErrorModule;

  beforeAll(async () => {
    await initPromise;
    const themesMod = await importRepoModule<{ THEME_OPTIONS: TThemeOption[] }>("packages/constants/src/themes.ts");
    themeOptions = themesMod.THEME_OPTIONS;
    editorConstants = await importRepoModule<TEditorConstantsModule>("packages/editor/src/constants/common.ts");
    toolbarI18n = await importRepoModule<TToolbarI18nModule>("apps/web/components/editor/toolbar-i18n.ts");
    bilingualSearch = await importRepoModule<TBilingualSearchModule>(
      "apps/web/components/power-k/ui/renderer/bilingual-search.ts"
    );
    appMetadata = await importRepoModule<TAppMetadataModule>("apps/web/helpers/app-metadata.helper.ts");
    localizedError = await importRepoModule<TLocalizedErrorModule>("apps/web/helpers/web-shell-error.helper.ts");
  });

  const enWebShell = flattenObject(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "en/web-shell.json"), "utf-8")) as Record<string, unknown>
  );
  const zhWebShell = flattenObject(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "zh-CN/web-shell.json"), "utf-8")) as Record<string, unknown>
  );

  it("maintains 100% key and placeholder parity in en and zh-CN web-shell namespace", () => {
    const enKeys = Object.keys(enWebShell).toSorted();
    const zhKeys = Object.keys(zhWebShell).toSorted();

    expect(enKeys.length).toBeGreaterThanOrEqual(180);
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
    expect(zhWebShell["web_shell.stickies.title"]).toBe("Stickies");
    for (const [key, value] of Object.entries(zhWebShell)) {
      expect(value, `Forbidden Sticky translation in ${key}`).not.toMatch(/便签|便利贴|贴纸/);
      expect(value, `Forbidden PI Chat wording in ${key}`).not.toMatch(/PI Chat|AI 聊天/i);
    }

    expect(zhWebShell["web_shell.pages.ai.ask_plane_ai"]).toContain("Plane AI");
    expect(zhWebShell["web_shell.pages.ai.plane_ai_writing"]).toContain("Plane AI");
    expect(zhWebShell["web_shell.power_k.empty.no_cycles"]).toContain("周期");
    expect(zhWebShell["web_shell.power_k.empty.no_modules"]).toContain("模块");
    expect(zhWebShell["web_shell.power_k.errors.epic_update_failed"]).toContain("史诗");
    expect(zhWebShell["web_shell.app.project_pages_title"]).toContain("页面");
    expect(zhWebShell["web_shell.power_k.clear_context_shortcut"]).toContain("Backspace");
  });

  it("switches dynamically between zh-CN and en for web-shell titles, pages, navigation, and interpolated templates", async () => {
    await setLanguage("zh-CN");
    expect(i18nInstance.t("web_shell.app.not_found_title")).toBe("404 - 页面未找到");
    expect(i18nInstance.t("web_shell.pages.header.connection_lost")).toBe("连接已断开");
    expect(i18nInstance.t("web_shell.navigation.app_rail.dock")).toBe("固定应用栏");
    expect(i18nInstance.t("web_shell.pages.ai.ask_plane_ai")).toBe("询问 Plane AI");
    expect(i18nInstance.t("web_shell.app.project_pages_title", { project: "Core" })).toContain("页面");
    expect(i18nInstance.t("web_shell.pages.realtime.deleted_by", { user: "Alice" })).toContain("删除");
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

  it("executes Power K bilingual search filtering for commands and all 6 THEME_OPTIONS in zh-CN and en", async () => {
    const translate = (key: string, options?: { lng?: string }) =>
      options?.lng ? i18nInstance.t(key, { lng: options.lng }) : i18nInstance.t(key);

    await setLanguage("zh-CN");
    const themeCmdKey = "power_k.preferences_actions.update_theme";
    const zhCmdLabel = i18nInstance.t(themeCmdKey);
    const cmdKeywords = bilingualSearch.getPowerKCommandKeywords(themeCmdKey, zhCmdLabel, undefined, translate);

    expect(zhCmdLabel).toContain("主题");
    expect(bilingualSearch.filterPowerKCommand(zhCmdLabel, "主题", cmdKeywords)).toBe(1);
    expect(bilingualSearch.filterPowerKCommand(zhCmdLabel, "theme", cmdKeywords)).toBe(1);
    expect(bilingualSearch.filterPowerKCommand(zhCmdLabel, "THEME", cmdKeywords)).toBe(1);
    expect(bilingualSearch.filterPowerKCommand(zhCmdLabel, "unrelated-query", cmdKeywords)).toBe(0);

    // Verify every THEME_OPTIONS item translates to real zh-CN and en labels (never raw English in zh-CN)
    expect(themeOptions.map((o) => o.i18n_label)).toEqual([
      "system_preference",
      "light",
      "dark",
      "light_contrast",
      "dark_contrast",
      "custom",
    ]);

    const zhThemeEntries = themeOptions.map((theme) => {
      const label = i18nInstance.t(theme.i18n_label);
      const keywords = bilingualSearch.getPowerKCommandKeywords(theme.i18n_label, label, undefined, translate);
      return { value: theme.value, label, keywords };
    });

    expect(zhThemeEntries.map((e) => e.label)).toEqual([
      "系统偏好",
      "浅色",
      "深色",
      "浅色高对比度",
      "深色高对比度",
      "自定义主题",
    ]);

    // Verify bilingual search filtering on theme submenu items
    const matchValues = (query: string) =>
      zhThemeEntries
        .filter((e) => bilingualSearch.filterPowerKCommand(e.label, query, e.keywords) === 1)
        .map((e) => e.value);

    expect(matchValues("系统")).toEqual(["system"]);
    expect(matchValues("system")).toEqual(["system"]);
    expect(matchValues("preference")).toEqual(["system"]);
    expect(matchValues("深色")).toEqual(["dark", "dark-contrast"]);
    expect(matchValues("dark")).toEqual(["dark", "dark-contrast"]);
    expect(matchValues("自定义")).toEqual(["custom"]);
    expect(matchValues("custom")).toEqual(["custom"]);

    await setLanguage("en");
    expect(themeOptions.map((theme) => i18nInstance.t(theme.i18n_label))).toEqual([
      "System Preference",
      "Light",
      "Dark",
      "Light high contrast",
      "Dark high contrast",
      "Custom theme",
    ]);
  });

  it("translates all shared editor toolbar items, typography options, and color labels by stable ID without altering commands", async () => {
    const realEditorItems: TEditorToolbarMenuItem[] = [
      ...editorConstants.TYPOGRAPHY_ITEMS,
      ...editorConstants.TOOLBAR_ITEMS.document.basic,
      ...editorConstants.TOOLBAR_ITEMS.document.alignment,
      ...editorConstants.TOOLBAR_ITEMS.document.list,
      ...editorConstants.TOOLBAR_ITEMS.document.userAction,
      ...editorConstants.TOOLBAR_ITEMS.document.complex,
    ];

    expect(realEditorItems.length).toBe(21);
    const renderKeys = realEditorItems.map((item) => item.renderKey);
    expect(new Set(renderKeys).size).toBe(21);
    expect(renderKeys.toSorted()).toEqual(Object.keys(toolbarI18n.EDITOR_TOOLBAR_ITEM_I18N_KEYS).toSorted());

    const alignmentEnWebLabels: Record<string, string> = {
      "text-align-left": "Align left",
      "text-align-center": "Align center",
      "text-align-right": "Align right",
    };

    await setLanguage("en");
    const tEn = (key: string) => i18nInstance.t(key);
    const enSnapshots = new Map<
      string,
      {
        name: string;
        itemKey: string;
        shortcut: string[] | undefined;
        extraProps: Record<string, unknown> | undefined;
        editors: string[];
      }
    >();

    for (const item of realEditorItems) {
      const enName = item.name;
      expect(enName.trim(), `Empty en name for ${item.renderKey}`).toBeTruthy();
      expect(enName, `Raw i18n key leaked in en for ${item.renderKey}`).not.toMatch(/^(editor_ui|web_shell|editor)\./);

      const webEnLabel = toolbarI18n.getEditorToolbarItemLabel(item, tEn);
      const expectedWebEnLabel = alignmentEnWebLabels[item.renderKey] ?? enName;
      expect(webEnLabel, `en Web toolbar label mismatch for ${item.renderKey}`).toBe(expectedWebEnLabel);

      enSnapshots.set(item.renderKey, {
        name: enName,
        itemKey: item.itemKey,
        shortcut: item.shortcut ? [...item.shortcut] : undefined,
        extraProps: item.extraProps ? { ...item.extraProps } : undefined,
        editors: [...item.editors],
      });
    }

    expect(editorConstants.COLORS_LIST.length).toBe(8);
    expect(editorConstants.COLORS_LIST.map((color) => color.key).toSorted()).toEqual(
      Object.keys(toolbarI18n.EDITOR_COLOR_I18N_KEYS).toSorted()
    );
    const enColorLabels = new Map<string, string>();
    for (const color of editorConstants.COLORS_LIST) {
      expect(color.label.trim(), `Empty en color label for ${color.key}`).toBeTruthy();
      expect(color.label, `Raw i18n key leaked in en for color ${color.key}`).not.toMatch(
        /^(editor_ui|web_shell|editor)\./
      );
      expect(toolbarI18n.getEditorColorLabel(color, tEn)).toBe(color.label);
      enColorLabels.set(color.key, color.label);
    }

    expect(editorConstants.EDITOR_FONT_STYLES.map((style) => style.key)).toEqual(["sans-serif", "serif", "monospace"]);
    expect(editorConstants.EDITOR_FONT_STYLES.map((style) => style.label)).toEqual(["Sans serif", "Serif", "Mono"]);

    await setLanguage("zh-CN");
    const tZh = (key: string) => i18nInstance.t(key);
    for (const item of realEditorItems) {
      const snapshot = enSnapshots.get(item.renderKey)!;
      expect(
        toolbarI18n.EDITOR_TOOLBAR_ITEM_I18N_KEYS[item.renderKey],
        `Missing i18n mapping for ${item.renderKey}`
      ).toBeTruthy();

      const liveZhName = item.name;
      const webZhLabel = toolbarI18n.getEditorToolbarItemLabel(item, tZh);
      expect(liveZhName, `zh-CN getter for ${item.renderKey} should not stay English`).not.toBe(snapshot.name);
      expect(liveZhName, `Raw i18n key leaked in zh-CN for ${item.renderKey}`).not.toMatch(
        /^(editor_ui|web_shell|editor)\./
      );
      expect(webZhLabel, `zh-CN label for ${item.renderKey} should not stay English`).not.toBe(snapshot.name);
      expect(webZhLabel).not.toBe(toolbarI18n.EDITOR_TOOLBAR_ITEM_I18N_KEYS[item.renderKey]);
      expect(liveZhName, `zh-CN editor constant should match Web toolbar label for ${item.renderKey}`).toBe(webZhLabel);

      // Commands, shortcuts, extraProps, and editor bindings must stay immutable across locale switches
      expect(item.itemKey).toBe(snapshot.itemKey);
      expect(item.shortcut).toEqual(snapshot.shortcut);
      expect(item.extraProps).toEqual(snapshot.extraProps);
      expect(item.editors).toEqual(snapshot.editors);
    }

    const itemByRenderKey = new Map(realEditorItems.map((item) => [item.renderKey, item]));
    expect(toolbarI18n.getEditorToolbarItemLabel(itemByRenderKey.get("bold")!, tZh)).toBe("粗体");
    expect(toolbarI18n.getEditorToolbarItemLabel(itemByRenderKey.get("italic")!, tZh)).toBe("斜体");
    expect(toolbarI18n.getEditorToolbarItemLabel(itemByRenderKey.get("text-align-left")!, tZh)).toBe("左对齐");
    expect(toolbarI18n.getEditorToolbarItemLabel(itemByRenderKey.get("to-do-list")!, tZh)).toBe("待办列表");
    expect(toolbarI18n.getEditorToolbarItemLabel(itemByRenderKey.get("h1")!, tZh)).toBe("一级标题");
    expect(toolbarI18n.getEditorToolbarItemLabel(itemByRenderKey.get("h2")!, tZh)).toBe("二级标题");
    expect(toolbarI18n.getEditorToolbarItemLabel(itemByRenderKey.get("h3")!, tZh)).toBe("三级标题");
    expect(toolbarI18n.getEditorToolbarItemLabel(itemByRenderKey.get("h4")!, tZh)).toBe("四级标题");
    expect(toolbarI18n.getEditorToolbarItemLabel(itemByRenderKey.get("h5")!, tZh)).toBe("五级标题");
    expect(toolbarI18n.getEditorToolbarItemLabel(itemByRenderKey.get("h6")!, tZh)).toBe("六级标题");
    expect(toolbarI18n.getEditorToolbarItemLabel(itemByRenderKey.get("table")!, tZh)).toBe("表格");
    expect(toolbarI18n.getEditorToolbarItemLabel(itemByRenderKey.get("image")!, tZh)).toBe("图片");
    expect(toolbarI18n.getEditorToolbarItemLabel({ renderKey: "future-action", name: "Future action" }, tZh)).toBe(
      "Future action"
    );

    expect(Object.keys(toolbarI18n.EDITOR_COLOR_I18N_KEYS).length).toBe(8);
    for (const color of editorConstants.COLORS_LIST) {
      const webZhColor = toolbarI18n.getEditorColorLabel(color, tZh);
      expect(color.label, `zh-CN color getter for ${color.key} should not stay English`).not.toBe(
        enColorLabels.get(color.key)
      );
      expect(color.label).not.toMatch(/^(editor_ui|web_shell|editor)\./);
      expect(webZhColor, `zh-CN Web color label for ${color.key} should not stay English`).not.toBe(
        enColorLabels.get(color.key)
      );
      expect(webZhColor).not.toBe(toolbarI18n.EDITOR_COLOR_I18N_KEYS[color.key]);
      if (color.key !== "peach") {
        expect(color.label, `zh-CN color mismatch for ${color.key}`).toBe(webZhColor);
      }
    }
    const colorByKey = new Map(editorConstants.COLORS_LIST.map((color) => [color.key, color]));
    expect(toolbarI18n.getEditorColorLabel(colorByKey.get("gray")!, tZh)).toBe("灰色");
    expect(toolbarI18n.getEditorColorLabel(colorByKey.get("light-blue")!, tZh)).toBe("浅蓝色");
    expect(toolbarI18n.getEditorColorLabel({ key: "custom-tint", label: "Custom tint" }, tZh)).toBe("Custom tint");

    expect(editorConstants.EDITOR_FONT_STYLES.map((style) => style.label)).toEqual(["无衬线", "衬线", "等宽"]);

    // Verify stable command IDs and shortcuts on real toolbar items
    expect(itemByRenderKey.get("bold")?.itemKey).toBe("bold");
    expect(itemByRenderKey.get("bold")?.shortcut).toEqual(["Cmd", "B"]);
    expect(itemByRenderKey.get("italic")?.shortcut).toEqual(["Cmd", "I"]);
    expect(itemByRenderKey.get("underline")?.shortcut).toEqual(["Cmd", "U"]);
    expect(itemByRenderKey.get("strikethrough")?.shortcut).toEqual(["Cmd", "Shift", "S"]);
    expect(itemByRenderKey.get("text-align-left")?.itemKey).toBe("text-align");
    expect(itemByRenderKey.get("text-align-left")?.shortcut).toEqual(["Cmd", "Shift", "L"]);
    expect(itemByRenderKey.get("text-align-left")?.extraProps).toEqual({ alignment: "left" });
    expect(itemByRenderKey.get("text-align-center")?.shortcut).toEqual(["Cmd", "Shift", "E"]);
    expect(itemByRenderKey.get("text-align-right")?.shortcut).toEqual(["Cmd", "Shift", "R"]);
    expect(itemByRenderKey.get("bulleted-list")?.shortcut).toEqual(["Cmd", "Shift", "7"]);
    expect(itemByRenderKey.get("numbered-list")?.shortcut).toEqual(["Cmd", "Shift", "8"]);
    expect(itemByRenderKey.get("to-do-list")?.shortcut).toEqual(["Cmd", "Shift", "9"]);
    expect(
      [...editorConstants.TOOLBAR_ITEMS.sticky.basic, ...editorConstants.TOOLBAR_ITEMS.sticky.list].map(
        (item) => item.itemKey
      )
    ).toEqual(["bold", "italic", "to-do-list"]);

    await setLanguage("en");
    for (const item of realEditorItems) {
      expect(item.name).toBe(enSnapshots.get(item.renderKey)!.name);
    }
    for (const color of editorConstants.COLORS_LIST) {
      expect(color.label).toBe(enColorLabels.get(color.key));
      expect(toolbarI18n.getEditorColorLabel(color, tEn)).toBe(enColorLabels.get(color.key));
    }
    expect(editorConstants.EDITOR_FONT_STYLES.map((style) => style.label)).toEqual(["Sans serif", "Serif", "Mono"]);
    expect(toolbarI18n.getEditorToolbarItemLabel(itemByRenderKey.get("bold")!, tEn)).toBe("Bold");
    expect(toolbarI18n.getEditorToolbarItemLabel(itemByRenderKey.get("h1")!, tEn)).toBe("Heading 1");

    for (const relPath of [
      "apps/web/components/editor/lite-text/toolbar.tsx",
      "apps/web/components/editor/sticky-editor/toolbar.tsx",
      "apps/web/components/pages/editor/toolbar/toolbar.tsx",
    ]) {
      const source = fs.readFileSync(path.join(REPO_ROOT, relPath), "utf-8");
      expect(source, `Raw item.name label in ${relPath}`).not.toMatch(/label=\{item\.name\}/);
      expect(source, `Raw item.name aria-label in ${relPath}`).not.toMatch(/aria-label=\{item\.name\}/);
    }
  });

  it("maps realtime page error codes and GPT 429 errors to localized messages with unknown-error fallback", async () => {
    await setLanguage("zh-CN");
    const tZh = (key: string) => i18nInstance.t(key);

    expect(localizedError.getRealtimePageErrorMessage("page_locked", tZh)).toBe("此页面已锁定，无法编辑。");
    expect(localizedError.getRealtimePageErrorMessage("page_archived", tZh)).toBe("此页面已归档，无法编辑。");
    expect(localizedError.getRealtimePageErrorMessage("content_too_large", tZh)).toBe(
      "页面内容超出大小限制，请精简内容后重试。"
    );
    expect(localizedError.getRealtimePageErrorMessage("unexpected_code", tZh)).toBe("发生错误");
    expect(localizedError.getRealtimePageErrorMessage(undefined, tZh)).toBe("发生错误");

    expect(
      localizedError.getGptAssistantErrorMessage({ status: 429, data: { error: "Rate limit exceeded" } }, tZh)
    ).toBe("请求过于频繁，请稍后重试。");
    expect(localizedError.getGptAssistantErrorMessage({ response: { status: 429 } }, tZh)).toBe(
      "请求过于频繁，请稍后重试。"
    );
    expect(
      localizedError.getGptAssistantErrorMessage({ status: 500, data: { error: "Raw backend English error" } }, tZh)
    ).toBe("发生错误，请重试。");

    await setLanguage("en");
    const tEn = (key: string) => i18nInstance.t(key);
    expect(localizedError.getRealtimePageErrorMessage("page_locked", tEn)).toBe(
      "This page is locked and cannot be edited."
    );
    expect(localizedError.getRealtimePageErrorMessage("page_archived", tEn)).toBe(
      "This page is archived and cannot be edited."
    );
    expect(localizedError.getRealtimePageErrorMessage("content_too_large", tEn)).toContain("maximum size limit");
    expect(localizedError.getGptAssistantErrorMessage({ status: 429 }, tEn)).toBe(
      "Too many requests. Please try again later."
    );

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
  });

  it("synchronizes client-side default app metadata and document.title for routes without PageHead without clobbering active PageHead", async () => {
    appMetadata.resetActivePageHeadRegistry();

    const metaAttrs: Record<string, string> = {
      'meta[name="description"]': "Static English description",
      'meta[property="og:title"]': "Plane | Simple, extensible, open-source project management tool.",
      'meta[property="og:description"]': "Static English OG description",
      'meta[property="og:image:alt"]': "Plane - Modern project management",
      'meta[name="twitter:image:alt"]': "Plane - Modern project management",
    };

    const mockDoc = {
      title: "Plane | Simple, extensible, open-source project management tool.",
      querySelector: (selector: string) =>
        selector in metaAttrs
          ? {
              setAttribute: (_name: string, value: string) => {
                metaAttrs[selector] = value;
              },
            }
          : null,
    };

    await setLanguage("zh-CN");
    const tZh = (key: string) => i18nInstance.t(key);

    // 1. Route WITHOUT PageHead: default title & meta tags switch to zh-CN
    appMetadata.syncDefaultAppMetadata(mockDoc, tZh);
    expect(mockDoc.title).toBe("Plane | 简洁、可扩展的开源项目管理工具。");
    expect(metaAttrs['meta[name="description"]']).toBe("开源项目管理工具，轻松管理工作项、周期与产品路线图");
    expect(metaAttrs['meta[property="og:title"]']).toBe("Plane | 简洁、可扩展的开源项目管理工具。");
    expect(metaAttrs['meta[property="og:image:alt"]']).toBe("Plane - 现代项目管理平台");

    // 2. Route WITH PageHead: child registers first, parent sync runs after — must NOT clobber PageHead title
    const pageHeadId = Symbol("test-page-head");
    appMetadata.registerPageHeadTitle(pageHeadId, "Core - 页面", mockDoc, tZh);
    expect(mockDoc.title).toBe("Core - 页面");
    appMetadata.syncDefaultAppMetadata(mockDoc, tZh);
    expect(mockDoc.title).toBe("Core - 页面");

    // 3. Navigating away to a route WITHOUT PageHead: unmounting PageHead restores localized default title
    appMetadata.unregisterPageHeadTitle(pageHeadId, mockDoc, tZh);
    expect(mockDoc.title).toBe("Plane | 简洁、可扩展的开源项目管理工具。");

    // 4. Switching language to en updates title and metadata back to English
    await setLanguage("en");
    const tEn = (key: string) => i18nInstance.t(key);
    appMetadata.syncDefaultAppMetadata(mockDoc, tEn);
    expect(mockDoc.title).toBe("Plane | Simple, extensible, open-source project management tool.");
    expect(metaAttrs['meta[name="description"]']).toBe(
      "Open-source project management tool to manage work items, cycles, and product roadmaps easily"
    );

    appMetadata.resetActivePageHeadRegistry();
  });

  it("localizes ExportPageModal titles, options, page formats, and content selections properly", async () => {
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

    expect(i18nInstance.t("web_shell.pages.export.pdf", { lng: "zh-CN" })).toBe("PDF");
    expect(i18nInstance.t("web_shell.pages.export.markdown", { lng: "zh-CN" })).toBe("Markdown");
    expect(i18nInstance.t("web_shell.pages.export.page_formats.letter", { lng: "zh-CN" })).toContain("Letter");
    expect(i18nInstance.t("web_shell.pages.export.page_formats.legal", { lng: "zh-CN" })).toContain("Legal");
    expect(i18nInstance.t("web_shell.pages.export.page_formats.tabloid", { lng: "zh-CN" })).toContain("Tabloid");
    expect(i18nInstance.t("web_shell.pages.export.content.everything", { lng: "zh-CN" })).toBe("全部内容");
    expect(i18nInstance.t("web_shell.pages.export.content.no_images", { lng: "zh-CN" })).toBe("不含图片");
  });
});
