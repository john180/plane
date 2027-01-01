/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

export const EDITOR_TOOLBAR_ITEM_I18N_KEYS: Record<string, string> = {
  text: "web_shell.pages.toolbar.text",
  h1: "web_shell.editor.toolbar_items.h1",
  h2: "web_shell.editor.toolbar_items.h2",
  h3: "web_shell.editor.toolbar_items.h3",
  h4: "web_shell.editor.toolbar_items.h4",
  h5: "web_shell.editor.toolbar_items.h5",
  h6: "web_shell.editor.toolbar_items.h6",
  bold: "web_shell.editor.toolbar_items.bold",
  italic: "web_shell.editor.toolbar_items.italic",
  underline: "web_shell.editor.toolbar_items.underline",
  strikethrough: "web_shell.editor.toolbar_items.strikethrough",
  "text-align-left": "editor.alignment.left",
  "text-align-center": "editor.alignment.center",
  "text-align-right": "editor.alignment.right",
  "bulleted-list": "web_shell.editor.toolbar_items.bulleted_list",
  "numbered-list": "web_shell.editor.toolbar_items.numbered_list",
  "to-do-list": "web_shell.editor.toolbar_items.to_do_list",
  quote: "web_shell.editor.toolbar_items.quote",
  code: "web_shell.editor.toolbar_items.code",
  table: "web_shell.editor.toolbar_items.table",
  image: "web_shell.editor.toolbar_items.image",
};

export const EDITOR_COLOR_I18N_KEYS: Record<string, string> = {
  gray: "web_shell.editor.sticky_colors.gray",
  peach: "web_shell.editor.sticky_colors.peach",
  pink: "web_shell.editor.sticky_colors.pink",
  orange: "web_shell.editor.sticky_colors.orange",
  green: "web_shell.editor.sticky_colors.green",
  "light-blue": "web_shell.editor.sticky_colors.light_blue",
  "dark-blue": "web_shell.editor.sticky_colors.dark_blue",
  purple: "web_shell.editor.sticky_colors.purple",
};

export function getEditorToolbarItemLabel(
  item: { renderKey: string; name: string },
  t: (key: string) => string
): string {
  const i18nKey = EDITOR_TOOLBAR_ITEM_I18N_KEYS[item.renderKey];
  if (!i18nKey) return item.name;
  const translated = t(i18nKey);
  return translated && translated !== i18nKey ? translated : item.name;
}

export function getEditorColorLabel(color: { key: string; label: string }, t: (key: string) => string): string {
  const i18nKey = EDITOR_COLOR_I18N_KEYS[color.key];
  if (!i18nKey) return color.label;
  const translated = t(i18nKey);
  return translated && translated !== i18nKey ? translated : color.label;
}
