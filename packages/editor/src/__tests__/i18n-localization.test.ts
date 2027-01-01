/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { Editor } from "@tiptap/core";
import { StarterKit } from "@tiptap/starter-kit";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TranslationProvider, setLanguage, translate } from "@plane/i18n";
import {
  COLORS_LIST,
  COMPLEX_ITEMS,
  EDITOR_FONT_STYLES,
  TEXT_ALIGNMENT_ITEMS,
  TOOLBAR_ITEMS,
  TYPOGRAPHY_ITEMS,
  USER_ACTION_ITEMS,
} from "@/constants/common";
import {
  BackgroundColorItem,
  HeadingOneItem,
  TextColorItem,
  TextItem,
  getEditorMenuItems,
} from "@/components/menus/menu-items";
import { IMAGE_ALIGNMENT_OPTIONS } from "@/extensions/custom-image/utils";
import { CustomPlaceholderExtension, LivePlaceholder } from "@/extensions/placeholder";
import { getSlashCommandFilteredSections } from "@/extensions/slash-commands/command-items-list";
import { SlashCommandsMenu, type SlashCommandsMenuProps } from "@/extensions/slash-commands/command-menu";
import { createColumnInsertButton, createRowInsertButton } from "@/extensions/table/plugins/insert-handlers/utils";
import { EFileError, isFileValid } from "@/helpers/file";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(async () => {
  await setLanguage("en");
});

describe("@plane/editor localization and live en <-> zh-CN switching", () => {
  it("evaluates shared menu/color/font constants dynamically while preserving stable keys and shortcuts", async () => {
    expect(TYPOGRAPHY_ITEMS[0].name).toBe("Text");
    expect(TYPOGRAPHY_ITEMS[1].name).toBe("Heading 1");
    expect(TYPOGRAPHY_ITEMS[1].itemKey).toBe("h1");
    expect(TEXT_ALIGNMENT_ITEMS[0].name).toBe("Left align");
    expect(TOOLBAR_ITEMS.document.basic[0].name).toBe("Bold");
    expect(TOOLBAR_ITEMS.document.basic[0].shortcut).toEqual(["Cmd", "B"]);
    expect(TOOLBAR_ITEMS.document.list[0].name).toBe("Bulleted list");
    expect(USER_ACTION_ITEMS[0].name).toBe("Quote");
    expect(COMPLEX_ITEMS[0].name).toBe("Table");
    expect(COLORS_LIST[0].label).toBe("Gray");
    expect(COLORS_LIST[0].key).toBe("gray");
    const peachColor = COLORS_LIST.find((color) => color.key === "peach");
    expect(peachColor?.label).toBe("Peach");
    expect(peachColor?.textColor).toBe("var(--editor-colors-peach-text)");
    expect(peachColor?.backgroundColor).toBe("var(--editor-colors-peach-background)");
    expect(EDITOR_FONT_STYLES[0].label).toBe("Sans serif");
    expect(EDITOR_FONT_STYLES[0].key).toBe("sans-serif");
    expect(IMAGE_ALIGNMENT_OPTIONS.map((o) => o.label)).toEqual(["Left", "Center", "Right"]);

    await setLanguage("zh-CN");

    expect(TYPOGRAPHY_ITEMS[0].name).toBe("正文");
    expect(TYPOGRAPHY_ITEMS[1].name).toBe("一级标题");
    expect(TYPOGRAPHY_ITEMS[1].itemKey).toBe("h1");
    expect(TEXT_ALIGNMENT_ITEMS[0].name).toBe("左对齐");
    expect(TOOLBAR_ITEMS.document.basic[0].name).toBe("粗体");
    expect(TOOLBAR_ITEMS.document.basic[0].itemKey).toBe("bold");
    expect(TOOLBAR_ITEMS.document.basic[0].shortcut).toEqual(["Cmd", "B"]);
    expect(TOOLBAR_ITEMS.document.list[0].name).toBe("无序列表");
    expect(USER_ACTION_ITEMS[0].name).toBe("引用");
    expect(COMPLEX_ITEMS[0].name).toBe("表格");
    expect(COLORS_LIST[0].label).toBe("灰色");
    expect(COLORS_LIST[0].key).toBe("gray");
    expect(peachColor?.label).toBe("蜜桃色");
    expect(peachColor?.textColor).toBe("var(--editor-colors-peach-text)");
    expect(peachColor?.backgroundColor).toBe("var(--editor-colors-peach-background)");
    expect(EDITOR_FONT_STYLES[0].label).toBe("无衬线");
    expect(EDITOR_FONT_STYLES[0].key).toBe("sans-serif");
    expect(IMAGE_ALIGNMENT_OPTIONS.map((o) => o.label)).toEqual(["左对齐", "居中", "右对齐"]);
    expect(IMAGE_ALIGNMENT_OPTIONS.map((o) => o.value)).toEqual(["left", "center", "right"]);
  });

  it("localizes slash commands and supports both English and Chinese search queries in zh-CN", async () => {
    const getSections = getSlashCommandFilteredSections({
      disabledExtensions: [],
      flaggedExtensions: [],
    });

    const enSections = getSections({ query: "" });
    const enGeneral = enSections.find((s) => s.key === "general");
    const enColors = enSections.find((s) => s.key === "text-colors");
    const enBgColors = enSections.find((s) => s.key === "background-colors");

    expect(enGeneral?.items.find((i) => i.commandKey === "h1")?.title).toBe("Heading 1");
    expect(enColors?.title).toBe("Colors");
    expect(enBgColors?.title).toBe("Background colors");

    await setLanguage("zh-CN");

    const zhSections = getSections({ query: "" });
    const zhGeneral = zhSections.find((s) => s.key === "general");
    const zhColors = zhSections.find((s) => s.key === "text-colors");
    const zhBgColors = zhSections.find((s) => s.key === "background-colors");

    expect(zhGeneral?.items.find((i) => i.commandKey === "h1")?.title).toBe("一级标题");
    expect(zhGeneral?.items.find((i) => i.commandKey === "table")?.title).toBe("表格");
    expect(zhColors?.title).toBe("颜色");
    expect(zhBgColors?.title).toBe("背景颜色");

    // Preserve command keys and IDs across locales
    expect(zhGeneral?.items.map((i) => i.commandKey)).toEqual(enGeneral?.items.map((i) => i.commandKey));

    // English search queries still match in zh-CN
    const enQueryTable = getSections({ query: "table" }).flatMap((s) => s.items);
    expect(enQueryTable.some((i) => i.commandKey === "table")).toBe(true);

    const enQueryH1 = getSections({ query: "heading 1" }).flatMap((s) => s.items);
    expect(enQueryH1.some((i) => i.commandKey === "h1")).toBe(true);

    const enQueryColor = getSections({ query: "light blue" }).flatMap((s) => s.items);
    expect(enQueryColor.some((i) => i.key === "text-color-light-blue")).toBe(true);

    // Chinese search queries match in zh-CN
    const zhQueryTable = getSections({ query: "表格" }).flatMap((s) => s.items);
    expect(zhQueryTable.some((i) => i.commandKey === "table")).toBe(true);

    const zhQueryTodo = getSections({ query: "待办" }).flatMap((s) => s.items);
    expect(zhQueryTodo.some((i) => i.commandKey === "to-do-list")).toBe(true);

    const zhQueryColor = getSections({ query: "浅蓝" }).flatMap((s) => s.items);
    expect(zhQueryColor.some((i) => i.key === "text-color-light-blue")).toBe(true);

    // Peach color aligns to 蜜桃色 while preserving legacy 桃色/桃 and English peach search aliases
    for (const peachQuery of ["蜜桃色", "桃色", "桃", "peach"]) {
      const peachMatches = getSections({ query: peachQuery }).flatMap((s) => s.items);
      expect(
        peachMatches.some((i) => i.key === "text-color-peach"),
        `query "${peachQuery}" should match text-color-peach`
      ).toBe(true);
      expect(
        peachMatches.some((i) => i.key === "background-color-peach"),
        `query "${peachQuery}" should match background-color-peach`
      ).toBe(true);
    }
  });

  it("updates editor placeholder decorations live on language switch without recreating the editor", async () => {
    const editor = new Editor({
      element: document.createElement("div"),
      content: "<h2></h2><p></p>",
      extensions: [StarterKit, CustomPlaceholderExtension({ placeholder: undefined, showPlaceholderOnEmpty: false })],
    });

    const getPlaceholders = () =>
      [...editor.view.dom.querySelectorAll("[data-placeholder]")].map((el) => el.getAttribute("data-placeholder"));

    editor.commands.setTextSelection(1);
    expect(getPlaceholders()).toEqual(["Heading 2"]);

    await setLanguage("zh-CN");
    expect(getPlaceholders()).toEqual(["标题 2"]);

    // Move caret into empty paragraph
    editor.commands.setTextSelection(3);
    expect(getPlaceholders()).toEqual(['按 "/" 唤起命令...']);

    await setLanguage("en");
    expect(getPlaceholders()).toEqual(["Press '/' for commands..."]);

    editor.destroy();
  });

  it("localizes file validation errors dynamically", async () => {
    const onError = vi.fn();
    const invalidTypeFile = new File(["hello"], "doc.txt", { type: "text/plain" });
    const oversizedFile = new File([new Uint8Array(3 * 1024 * 1024)], "big.png", { type: "image/png" });

    isFileValid({ acceptedMimeTypes: ["image/png"], file: invalidTypeFile, maxFileSize: 2 * 1024 * 1024, onError });
    expect(onError).toHaveBeenLastCalledWith(EFileError.INVALID_FILE_TYPE, "Invalid file type.");

    isFileValid({ acceptedMimeTypes: ["image/png"], file: oversizedFile, maxFileSize: 2 * 1024 * 1024, onError });
    expect(onError).toHaveBeenLastCalledWith(
      EFileError.FILE_SIZE_TOO_LARGE,
      "File size too large. Please select a file smaller than 2MB."
    );

    await setLanguage("zh-CN");

    isFileValid({ acceptedMimeTypes: ["image/png"], file: invalidTypeFile, maxFileSize: 2 * 1024 * 1024, onError });
    expect(onError).toHaveBeenLastCalledWith(EFileError.INVALID_FILE_TYPE, "无效的文件类型。");

    isFileValid({ acceptedMimeTypes: ["image/png"], file: oversizedFile, maxFileSize: 2 * 1024 * 1024, onError });
    expect(onError).toHaveBeenLastCalledWith(EFileError.FILE_SIZE_TOO_LARGE, "文件过大。请选择小于 2 MB 的文件。");
  });

  it("localizes table insert button title and ariaLabel in en and zh-CN", async () => {
    const dummyEditor = {} as Editor;
    const dummyTableInfo = {
      tableElement: document.createElement("table"),
      tableNode: {} as never,
      tablePos: 0,
    };

    const enColBtn = createColumnInsertButton(dummyEditor, dummyTableInfo);
    const enRowBtn = createRowInsertButton(dummyEditor, dummyTableInfo);
    expect(enColBtn.title).toBe("Insert columns");
    expect(enRowBtn.title).toBe("Insert rows");

    await setLanguage("zh-CN");

    const zhColBtn = createColumnInsertButton(dummyEditor, dummyTableInfo);
    const zhRowBtn = createRowInsertButton(dummyEditor, dummyTableInfo);
    expect(zhColBtn.title).toBe("插入列");
    expect(zhRowBtn.title).toBe("插入行");
  });

  it("evaluates menu-items dynamically via getters even when cached and uses pre-bundled color keys", async () => {
    const dummyEditor = {
      isActive: () => false,
      state: { selection: { from: 0 } },
    } as unknown as Editor;

    // Cache menu item instances while language is English
    const textItem = TextItem(dummyEditor);
    const headingOneItem = HeadingOneItem(dummyEditor);
    const textColorItem = TextColorItem(dummyEditor);
    const bgColorItem = BackgroundColorItem(dummyEditor);
    const allItems = getEditorMenuItems(dummyEditor);

    expect(textItem.name).toBe("Text");
    expect(headingOneItem.name).toBe("Heading 1");
    expect(textColorItem.name).toBe("Color");
    expect(bgColorItem.name).toBe("Background color");
    expect(allItems.some((item) => item.name.includes("."))).toBe(false);

    await setLanguage("zh-CN");

    // Existing cached objects reflect zh-CN immediately without re-invoking factory
    expect(textItem.name).toBe("正文");
    expect(headingOneItem.name).toBe("一级标题");
    expect(textColorItem.name).toBe("颜色");
    expect(bgColorItem.name).toBe("背景颜色");
    expect(allItems.find((item) => item.key === "text-align")?.name).toBe("文本对齐");
    expect(allItems.some((item) => item.name.includes("."))).toBe(false);
  });

  it("keeps rendered SlashCommandsMenu live across en -> zh-CN -> en without re-calling getSections and preserves external options", async () => {
    const externalOption = {
      commandKey: "text" as const,
      key: "custom-external-option",
      title: "Custom External Command",
      description: "Custom external description",
      searchTerms: ["custom", "external"],
      icon: React.createElement("span", null, "*"),
      command: vi.fn(),
      section: "general" as const,
      pushAfter: "text" as const,
    };

    const getSections = getSlashCommandFilteredSections({
      disabledExtensions: [],
      flaggedExtensions: [],
      additionalOptions: [externalOption],
    });

    // Fetch sections ONCE in English and reuse the exact same array while the menu stays open
    const openSections = getSections({ query: "" });
    const textItem = openSections.find((s) => s.key === "general")?.items.find((i) => i.commandKey === "text");
    const h1Item = openSections.find((s) => s.key === "general")?.items.find((i) => i.commandKey === "h1");
    const colorSection = openSections.find((s) => s.key === "text-colors");
    const bgColorSection = openSections.find((s) => s.key === "background-colors");

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    const menuProps = {
      editor: {} as Editor,
      range: { from: 0, to: 0 },
      query: "",
      text: "/",
      items: openSections,
      command: vi.fn(),
      decorationNode: null,
      clientRect: null,
      onClose: vi.fn(),
    } as unknown as SlashCommandsMenuProps;

    await act(async () => {
      root.render(React.createElement(TranslationProvider, null, React.createElement(SlashCommandsMenu, menuProps)));
    });

    expect(container.textContent).toContain("Heading 1");
    expect(container.textContent).toContain("Colors");
    expect(container.textContent).toContain("Background colors");
    expect(container.textContent).toContain("Default background");
    expect(container.textContent).toContain("Light blue");
    expect(container.textContent).toContain("Custom External Command");
    expect(textItem?.description).toBe("Just start typing with plain text.");
    expect(h1Item?.title).toBe("Heading 1");
    expect(colorSection?.title).toBe("Colors");
    expect(bgColorSection?.title).toBe("Background colors");

    // Switch en -> zh-CN while keeping the exact same openSections props (no re-calling getSections)
    await act(async () => {
      await setLanguage("zh-CN");
    });

    expect(container.textContent).toContain("一级标题");
    expect(container.textContent).toContain("颜色");
    expect(container.textContent).toContain("背景颜色");
    expect(container.textContent).toContain("默认背景");
    expect(container.textContent).toContain("浅蓝色");
    expect(container.textContent).toContain("Custom External Command");
    expect(container.textContent).not.toContain("Heading 1");
    expect(container.textContent).not.toContain("Colors");
    expect(container.textContent).not.toContain("Background colors");
    expect(container.textContent).not.toContain("Default background");
    expect(textItem?.description).toBe("直接输入纯文本。");
    expect(h1Item?.title).toBe("一级标题");
    expect(colorSection?.title).toBe("颜色");
    expect(bgColorSection?.title).toBe("背景颜色");

    // Switch zh-CN -> en bidirectionally while menu stays open
    await act(async () => {
      await setLanguage("en");
    });

    expect(container.textContent).toContain("Heading 1");
    expect(container.textContent).toContain("Colors");
    expect(container.textContent).toContain("Background colors");
    expect(container.textContent).toContain("Default background");
    expect(container.textContent).toContain("Light blue");
    expect(container.textContent).toContain("Custom External Command");
    expect(textItem?.description).toBe("Just start typing with plain text.");
    expect(h1Item?.title).toBe("Heading 1");
    expect(colorSection?.title).toBe("Colors");
    expect(bgColorSection?.title).toBe("Background colors");

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("matches every built-in slash command by its original English title in zh-CN (including Default background) and supports Chinese queries in en", async () => {
    const getSections = getSlashCommandFilteredSections({
      disabledExtensions: [],
      flaggedExtensions: [],
    });

    // Chinese color query matches even when current locale is en
    const zhColorInEn = getSections({ query: "浅蓝" }).flatMap((s) => s.items);
    expect(zhColorInEn.some((i) => i.key === "text-color-light-blue")).toBe(true);

    // Snapshot every built-in item's original English title in en
    const enItems = getSections({ query: "" })
      .flatMap((s) => s.items)
      .map((item) => ({ key: item.key, enTitle: item.title }));
    expect(
      enItems.some((item) => item.key === "background-color-default" && item.enTitle === "Default background")
    ).toBe(true);

    await setLanguage("zh-CN");

    // Every built-in item must remain searchable by its original English title in zh-CN
    for (const { key, enTitle } of enItems) {
      const matchedKeys = getSections({ query: enTitle })
        .flatMap((s) => s.items)
        .map((item) => item.key);
      expect(matchedKeys, `expected "${enTitle}" to match "${key}" in zh-CN`).toContain(key);
    }

    // Explicit checks for Default background in both English and Chinese
    expect(
      getSections({ query: "Default background" })
        .flatMap((s) => s.items)
        .some((item) => item.key === "background-color-default")
    ).toBe(true);
    expect(
      getSections({ query: "默认背景" })
        .flatMap((s) => s.items)
        .some((item) => item.key === "background-color-default")
    ).toBe(true);
  });

  it("updates LivePlaceholder untitled title editor placeholder dynamically without recreating editor", async () => {
    const editor = new Editor({
      element: document.createElement("div"),
      content: "<h1></h1>",
      extensions: [
        StarterKit,
        LivePlaceholder.configure({
          placeholder: () => translate("editor_ui.placeholder.untitled"),
          includeChildren: true,
          showOnlyWhenEditable: false,
        }),
      ],
    });

    const getPlaceholders = () =>
      [...editor.view.dom.querySelectorAll("[data-placeholder]")].map((el) => el.getAttribute("data-placeholder"));

    expect(getPlaceholders()).toEqual(["Untitled"]);

    await setLanguage("zh-CN");
    expect(getPlaceholders()).toEqual(["未命名"]);
    expect(translate("editor_ui.placeholder.untitled")).toBe(translate("untitled"));

    // User-authored title text must remain untouched across language switches
    editor.commands.setContent("<h1>User Title</h1>");
    const titleBeforeSwitch = editor.getText();
    expect(titleBeforeSwitch.trim()).toBe("User Title");
    await setLanguage("en");
    expect(editor.getText()).toBe(titleBeforeSwitch);
    editor.commands.setContent("<h1></h1>");
    expect(getPlaceholders()).toEqual(["Untitled"]);

    editor.destroy();
  });

  it("localizes NO_FILE_SELECTED error in isFileValid dynamically", async () => {
    const onError = vi.fn();

    isFileValid({
      acceptedMimeTypes: ["image/png"],
      file: null as unknown as File,
      maxFileSize: 2 * 1024 * 1024,
      onError,
    });
    expect(onError).toHaveBeenLastCalledWith(
      EFileError.NO_FILE_SELECTED,
      "No file selected. Please select a file to upload."
    );

    await setLanguage("zh-CN");

    isFileValid({
      acceptedMimeTypes: ["image/png"],
      file: null as unknown as File,
      maxFileSize: 2 * 1024 * 1024,
      onError,
    });
    expect(onError).toHaveBeenLastCalledWith(EFileError.NO_FILE_SELECTED, "未选择文件。请选择要上传的文件。");
  });
});
