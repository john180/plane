/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { Editor } from "@tiptap/core";
import { StarterKit } from "@tiptap/starter-kit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setLanguage } from "@plane/i18n";
import {
  COLORS_LIST,
  COMPLEX_ITEMS,
  EDITOR_FONT_STYLES,
  TEXT_ALIGNMENT_ITEMS,
  TOOLBAR_ITEMS,
  TYPOGRAPHY_ITEMS,
  USER_ACTION_ITEMS,
} from "@/constants/common";
import { IMAGE_ALIGNMENT_OPTIONS } from "@/extensions/custom-image/utils";
import { CustomPlaceholderExtension } from "@/extensions/placeholder";
import { getSlashCommandFilteredSections } from "@/extensions/slash-commands/command-items-list";
import { createColumnInsertButton, createRowInsertButton } from "@/extensions/table/plugins/insert-handlers/utils";
import { EFileError, isFileValid } from "@/helpers/file";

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
});
