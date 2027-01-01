/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import {
  ChatOutline,
  CodeOutline,
  H1Outline,
  H2Outline,
  H3Outline,
  H4Outline,
  H5Outline,
  H6Outline,
  ImageOutline,
  ListOutline,
  MinusSquareOutline,
  NumberedListOutline,
  QuoteOutline,
  ReactionOutline,
  TableEditorOutline,
  TextOutline,
  ToDoOutline,
} from "@makeplane/propel/icons";
import { translate } from "@plane/i18n";
// constants
import { COLORS_LIST } from "@/constants/common";
// helpers
import {
  insertTableCommand,
  toggleBlockquote,
  toggleBulletList,
  toggleOrderedList,
  toggleTaskList,
  toggleHeading,
  toggleTextColor,
  toggleBackgroundColor,
  insertImage,
  insertCallout,
  setText,
  openEmojiPicker,
} from "@/helpers/editor-commands";
// plane editor extensions
import { coreEditorAdditionalSlashCommandOptions } from "@/extensions/additional-slash-command-options";
// types
import type { CommandProps, ISlashCommandItem, TSlashCommandSectionKeys } from "@/types";
// local types
import type { TExtensionProps, TSlashCommandAdditionalOption } from "./root";

export type TSlashCommandSection = {
  key: TSlashCommandSectionKeys;
  title?: string;
  items: ISlashCommandItem[];
};

export const getSlashCommandFilteredSections =
  (args: TExtensionProps) =>
  ({ query }: { query: string }): TSlashCommandSection[] => {
    const { additionalOptions: externalAdditionalOptions, disabledExtensions, flaggedExtensions } = args;
    const SLASH_COMMAND_SECTIONS: TSlashCommandSection[] = [
      {
        key: "general",
        items: [
          {
            commandKey: "text",
            key: "text",
            title: translate("editor_ui.menu_items.text"),
            description: translate("editor_ui.slash_commands.descriptions.text"),
            searchTerms: ["text", "p", "paragraph", "正文", "文本", "段落"],
            icon: <TextOutline className="size-3.5" />,
            command: ({ editor, range }) => setText(editor, range),
          },
          {
            commandKey: "h1",
            key: "h1",
            title: translate("editor_ui.menu_items.heading_1"),
            description: translate("editor_ui.slash_commands.descriptions.heading_1"),
            searchTerms: ["heading 1", "h1", "title", "big", "large", "一级标题", "标题1", "大标题"],
            icon: <H1Outline className="size-3.5" />,
            command: ({ editor, range }) => toggleHeading(editor, 1, range),
          },
          {
            commandKey: "h2",
            key: "h2",
            title: translate("editor_ui.menu_items.heading_2"),
            description: translate("editor_ui.slash_commands.descriptions.heading_2"),
            searchTerms: ["heading 2", "h2", "subtitle", "medium", "二级标题", "标题2", "副标题"],
            icon: <H2Outline className="size-3.5" />,
            command: ({ editor, range }) => toggleHeading(editor, 2, range),
          },
          {
            commandKey: "h3",
            key: "h3",
            title: translate("editor_ui.menu_items.heading_3"),
            description: translate("editor_ui.slash_commands.descriptions.heading_3"),
            searchTerms: ["heading 3", "h3", "subtitle", "small", "三级标题", "标题3", "小标题"],
            icon: <H3Outline className="size-3.5" />,
            command: ({ editor, range }) => toggleHeading(editor, 3, range),
          },
          {
            commandKey: "h4",
            key: "h4",
            title: translate("editor_ui.menu_items.heading_4"),
            description: translate("editor_ui.slash_commands.descriptions.heading_4"),
            searchTerms: ["heading 4", "h4", "subtitle", "small", "四级标题", "标题4", "小标题"],
            icon: <H4Outline className="size-3.5" />,
            command: ({ editor, range }) => toggleHeading(editor, 4, range),
          },
          {
            commandKey: "h5",
            key: "h5",
            title: translate("editor_ui.menu_items.heading_5"),
            description: translate("editor_ui.slash_commands.descriptions.heading_5"),
            searchTerms: ["heading 5", "h5", "subtitle", "small", "五级标题", "标题5", "小标题"],
            icon: <H5Outline className="size-3.5" />,
            command: ({ editor, range }) => toggleHeading(editor, 5, range),
          },
          {
            commandKey: "h6",
            key: "h6",
            title: translate("editor_ui.menu_items.heading_6"),
            description: translate("editor_ui.slash_commands.descriptions.heading_6"),
            searchTerms: ["heading 6", "h6", "subtitle", "small", "六级标题", "标题6", "小标题"],
            icon: <H6Outline className="size-3.5" />,
            command: ({ editor, range }) => toggleHeading(editor, 6, range),
          },

          {
            commandKey: "numbered-list",
            key: "numbered-list",
            title: translate("editor_ui.menu_items.numbered_list"),
            description: translate("editor_ui.slash_commands.descriptions.numbered_list"),
            searchTerms: ["numbered list", "ordered", "有序列表", "编号列表", "数字列表"],
            icon: <NumberedListOutline className="size-3.5" />,
            command: ({ editor, range }) => toggleOrderedList(editor, range),
          },
          {
            commandKey: "bulleted-list",
            key: "bulleted-list",
            title: translate("editor_ui.menu_items.bulleted_list"),
            description: translate("editor_ui.slash_commands.descriptions.bulleted_list"),
            searchTerms: ["bulleted list", "unordered", "point", "无序列表", "项目符号", "列表"],
            icon: <ListOutline className="size-3.5" />,
            command: ({ editor, range }) => toggleBulletList(editor, range),
          },
          {
            commandKey: "to-do-list",
            key: "to-do-list",
            title: translate("editor_ui.menu_items.todo_list"),
            description: translate("editor_ui.slash_commands.descriptions.todo_list"),
            searchTerms: [
              "to-do list",
              "todo",
              "task",
              "list",
              "check",
              "checkbox",
              "待办列表",
              "待办",
              "任务列表",
              "复选框",
            ],
            icon: <ToDoOutline className="size-3.5" />,
            command: ({ editor, range }) => toggleTaskList(editor, range),
          },
          {
            commandKey: "table",
            key: "table",
            title: translate("editor_ui.menu_items.table"),
            description: translate("editor_ui.slash_commands.descriptions.table"),
            searchTerms: ["table", "cell", "db", "data", "tabular", "表格", "单元格"],
            icon: <TableEditorOutline className="size-3.5" />,
            command: ({ editor, range }) => insertTableCommand(editor, range),
          },
          {
            commandKey: "quote",
            key: "quote",
            title: translate("editor_ui.menu_items.quote"),
            description: translate("editor_ui.slash_commands.descriptions.quote"),
            searchTerms: ["quote", "blockquote", "引用"],
            icon: <QuoteOutline className="size-3.5" />,
            command: ({ editor, range }) => toggleBlockquote(editor, range),
          },
          {
            commandKey: "code",
            key: "code",
            title: translate("editor_ui.menu_items.code"),
            description: translate("editor_ui.slash_commands.descriptions.code"),
            searchTerms: ["code", "codeblock", "代码", "代码块"],
            icon: <CodeOutline className="size-3.5" />,
            command: ({ editor, range }) => editor.chain().focus().deleteRange(range).toggleCodeBlock().run(),
          },
          {
            commandKey: "callout",
            key: "callout",
            title: translate("editor_ui.menu_items.callout"),
            icon: <ChatOutline className="size-3.5" />,
            description: translate("editor_ui.slash_commands.descriptions.callout"),
            searchTerms: ["callout", "comment", "message", "info", "alert", "提示框", "提示", "高亮块"],
            command: ({ editor, range }: CommandProps) => insertCallout(editor, range),
          },
          {
            commandKey: "divider",
            key: "divider",
            title: translate("editor_ui.menu_items.divider"),
            description: translate("editor_ui.slash_commands.descriptions.divider"),
            searchTerms: ["line", "divider", "horizontal", "rule", "separate", "分割线", "分隔线", "水平线"],
            icon: <MinusSquareOutline className="size-3.5" />,
            command: ({ editor, range }) => editor.chain().focus().deleteRange(range).setHorizontalRule().run(),
          },
          {
            commandKey: "emoji",
            key: "emoji",
            title: translate("editor_ui.menu_items.emoji"),
            description: translate("editor_ui.slash_commands.descriptions.emoji"),
            searchTerms: ["emoji", "icons", "reaction", "emoticon", "emotags", "表情", "表情符号"],
            icon: <ReactionOutline className="size-3.5" />,
            command: ({ editor, range }) => {
              openEmojiPicker(editor, range);
            },
          },
        ],
      },
      {
        key: "text-colors",
        title: translate("editor_ui.slash_commands.sections.colors"),
        items: [
          {
            commandKey: "text-color",
            key: "text-color-default",
            title: translate("editor_ui.colors.default"),
            description: translate("editor_ui.slash_commands.descriptions.text_color"),
            searchTerms: ["color", "text", "default", "默认", "颜色", "文字颜色"],
            icon: <TextOutline className="size-3.5 text-primary" />,
            command: ({ editor, range }) => toggleTextColor(undefined, editor, range),
          },
          ...COLORS_LIST.map(
            (color) =>
              ({
                commandKey: "text-color",
                key: `text-color-${color.key}`,
                title: color.label,
                description: translate("editor_ui.slash_commands.descriptions.text_color"),
                searchTerms: [
                  "color",
                  "text",
                  color.key,
                  color.key.replace(/-/g, " "),
                  color.label,
                  "颜色",
                  "文字颜色",
                ],

                icon: (
                  <TextOutline
                    className="size-3.5"
                    style={{
                      color: color.textColor,
                    }}
                  />
                ),

                command: ({ editor, range }) => toggleTextColor(color.key, editor, range),
              }) as ISlashCommandItem
          ),
        ],
      },
      {
        key: "background-colors",
        title: translate("editor_ui.slash_commands.sections.background_colors"),
        items: [
          {
            commandKey: "background-color",
            key: "background-color-default",
            title: translate("editor_ui.colors.default_background"),
            description: translate("editor_ui.slash_commands.descriptions.background_color"),
            searchTerms: ["color", "bg", "background", "default", "默认背景", "背景", "背景颜色"],
            icon: <TextOutline className="size-3.5" />,
            iconContainerStyle: {
              borderRadius: "4px",
              backgroundColor: "var(--background-color-surface-1)",
              border: "1px solid var(--border-color-strong)",
            },
            command: ({ editor, range }) => toggleTextColor(undefined, editor, range),
          },
          ...COLORS_LIST.map(
            (color) =>
              ({
                commandKey: "background-color",
                key: `background-color-${color.key}`,
                title: color.label,
                description: translate("editor_ui.slash_commands.descriptions.background_color"),
                searchTerms: [
                  "color",
                  "bg",
                  "background",
                  color.key,
                  color.key.replace(/-/g, " "),
                  color.label,
                  "背景",
                  "背景颜色",
                ],
                icon: <TextOutline className="size-3.5" />,

                iconContainerStyle: {
                  borderRadius: "4px",
                  backgroundColor: color.backgroundColor,
                },

                command: ({ editor, range }) => toggleBackgroundColor(color.key, editor, range),
              }) as ISlashCommandItem
          ),
        ],
      },
    ];

    const internalAdditionalOptions: TSlashCommandAdditionalOption[] = [];
    if (!disabledExtensions?.includes("image")) {
      internalAdditionalOptions.push({
        commandKey: "image",
        key: "image",
        title: translate("editor_ui.menu_items.image"),
        icon: <ImageOutline className="size-3.5" />,
        description: translate("editor_ui.slash_commands.descriptions.image"),
        searchTerms: ["image", "img", "photo", "picture", "media", "upload", "图片", "照片", "图像"],
        command: ({ editor, range }: CommandProps) => insertImage({ editor, event: "insert", range }),
        section: "general",
        pushAfter: "code",
      });
    }

    [
      ...internalAdditionalOptions,
      ...(externalAdditionalOptions ?? []),
      ...coreEditorAdditionalSlashCommandOptions({
        disabledExtensions,
        flaggedExtensions,
      }),
    ]?.forEach((item) => {
      const sectionToPushTo = SLASH_COMMAND_SECTIONS.find((s) => s.key === item.section) ?? SLASH_COMMAND_SECTIONS[0];
      const itemIndexToPushAfter = sectionToPushTo.items.findIndex((i) => i.commandKey === item.pushAfter);
      if (itemIndexToPushAfter !== -1) {
        sectionToPushTo.items.splice(itemIndexToPushAfter + 1, 0, item);
      } else {
        sectionToPushTo.items.push(item);
      }
    });

    const filteredSlashSections = SLASH_COMMAND_SECTIONS.map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        if (typeof query !== "string") return;

        const lowercaseQuery = query.toLowerCase();
        return (
          item.title.toLowerCase().includes(lowercaseQuery) ||
          item.description.toLowerCase().includes(lowercaseQuery) ||
          item.searchTerms.some((t) => t.toLowerCase().includes(lowercaseQuery))
        );
      }),
    }));

    return filteredSlashSections.filter((s) => s.items.length !== 0);
  };
