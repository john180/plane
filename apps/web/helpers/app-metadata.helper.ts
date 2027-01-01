/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

export type TMetadataDocument = {
  title: string;
  querySelector: (selector: string) => { setAttribute: (name: string, value: string) => void } | null;
};

const activePageHeadEntries = new Map<symbol, string | undefined>();

export function getActivePageHeadCount(): number {
  return activePageHeadEntries.size;
}

export function resetActivePageHeadRegistry(): void {
  activePageHeadEntries.clear();
}

export function syncDefaultAppMetadata(
  doc: TMetadataDocument,
  t: (key: string) => string,
  options?: { updateTitleWhenNoPageHead?: boolean }
): void {
  const defaultTitle = t("web_shell.app.default_title");
  const defaultDescription = t("web_shell.app.default_description");
  const defaultImageAlt = t("web_shell.app.default_image_alt");

  const metaUpdates: Array<[string, string]> = [
    ['meta[name="description"]', defaultDescription],
    ['meta[property="og:title"]', defaultTitle],
    ['meta[property="og:description"]', defaultDescription],
    ['meta[property="og:image:alt"]', defaultImageAlt],
    ['meta[name="twitter:image:alt"]', defaultImageAlt],
  ];

  for (const [selector, content] of metaUpdates) {
    const el = doc.querySelector(selector);
    if (el) el.setAttribute("content", content);
  }

  if (options?.updateTitleWhenNoPageHead !== false && activePageHeadEntries.size === 0) {
    doc.title = defaultTitle;
  }
}

export function registerPageHeadTitle(
  id: symbol,
  title: string | undefined,
  doc: Pick<TMetadataDocument, "title">,
  t: (key: string) => string
): void {
  activePageHeadEntries.set(id, title);
  doc.title = title || t("web_shell.app.default_title");
}

export function unregisterPageHeadTitle(
  id: symbol,
  doc: Pick<TMetadataDocument, "title">,
  t: (key: string) => string
): void {
  activePageHeadEntries.delete(id);
  const remaining = Array.from(activePageHeadEntries.values());
  if (remaining.length > 0) {
    const latestTitle = remaining[remaining.length - 1];
    doc.title = latestTitle || t("web_shell.app.default_title");
  } else {
    doc.title = t("web_shell.app.default_title");
  }
}
