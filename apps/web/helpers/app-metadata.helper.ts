/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

export type TPageHeadId = symbol | string;

export type TMetadataElement = {
  setAttribute: (name: string, value: string) => void;
};

export type TMetadataDocument = {
  title: string;
  documentElement?: { lang?: string };
  head?: { appendChild: (node: never) => unknown } | null;
  createElement?: (tagName: "meta") => TMetadataElement;
  querySelector: (selector: string) => TMetadataElement | null;
};

export const WEB_MANIFEST_HREF_EN = "/site.webmanifest.json";
export const WEB_MANIFEST_HREF_ZH_CN = "/site.webmanifest.zh-CN.json";

const WEB_META_FALLBACKS = {
  "web_shell.app.default_title": "Plane | Simple, extensible, open-source project management tool.",
  "web_shell.app.default_description":
    "Open-source project management tool to manage work items, cycles, and product roadmaps easily",
  "web_shell.app.default_image_alt": "Plane - Modern project management",
  "web_shell.app.not_found_title": "404 - Page Not Found",
} as const;

export type TWebMetaFallbackKey = keyof typeof WEB_META_FALLBACKS;

const activePageHeadEntries = new Map<TPageHeadId, string | undefined>();

export function getActivePageHeadCount(): number {
  return activePageHeadEntries.size;
}

export function resetActivePageHeadRegistry(): void {
  activePageHeadEntries.clear();
}

export function resolveMetaTranslation(
  t: (key: string) => string,
  key: string,
  fallback: string,
  hasKey?: (key: string) => boolean
): string {
  if (hasKey && !hasKey(key)) {
    return fallback;
  }
  const translated = t(key);
  if (!translated || translated === key) {
    return fallback;
  }
  return translated;
}

export function resolveWebMetaFallback(key: TWebMetaFallbackKey): string {
  return WEB_META_FALLBACKS[key];
}

export function resolveWebManifestHref(language?: string): string {
  return language === "zh-CN" ? WEB_MANIFEST_HREF_ZH_CN : WEB_MANIFEST_HREF_EN;
}

function resolveDefaultWebTitle(t: (key: string) => string): string {
  return resolveMetaTranslation(t, "web_shell.app.default_title", WEB_META_FALLBACKS["web_shell.app.default_title"]);
}

function applyActivePageHeadTitle(doc: Pick<TMetadataDocument, "title">, t: (key: string) => string): void {
  const entries = Array.from(activePageHeadEntries.values());
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    const candidate = entries[i];
    if (candidate) {
      doc.title = candidate;
      return;
    }
  }
  doc.title = resolveDefaultWebTitle(t);
}

function upsertMetaTag(
  doc: TMetadataDocument,
  attrName: "name" | "property",
  attrValue: string,
  content: string
): void {
  const existing = doc.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (existing) {
    existing.setAttribute("content", content);
    return;
  }
  if (doc.head && doc.createElement) {
    const meta = doc.createElement("meta");
    meta.setAttribute(attrName, attrValue);
    meta.setAttribute("content", content);
    (doc.head.appendChild as (node: TMetadataElement) => unknown)(meta);
  }
}

export function syncDefaultAppMetadata(
  doc: TMetadataDocument,
  t: (key: string) => string,
  options?: { updateTitleWhenNoPageHead?: boolean; language?: string }
): void {
  const defaultTitle = resolveDefaultWebTitle(t);
  const defaultDescription = resolveMetaTranslation(
    t,
    "web_shell.app.default_description",
    WEB_META_FALLBACKS["web_shell.app.default_description"]
  );
  const defaultImageAlt = resolveMetaTranslation(
    t,
    "web_shell.app.default_image_alt",
    WEB_META_FALLBACKS["web_shell.app.default_image_alt"]
  );

  const metaUpdates: Array<["name" | "property", string, string]> = [
    ["name", "description", defaultDescription],
    ["property", "og:title", defaultTitle],
    ["property", "og:description", defaultDescription],
    ["property", "og:image:alt", defaultImageAlt],
    ["name", "twitter:image:alt", defaultImageAlt],
  ];

  for (const [attrName, attrValue, content] of metaUpdates) {
    upsertMetaTag(doc, attrName, attrValue, content);
  }

  const resolvedLanguage = options?.language ?? doc.documentElement?.lang;
  if (resolvedLanguage) {
    const manifestLink = doc.querySelector('link[rel="manifest"]');
    if (manifestLink) {
      manifestLink.setAttribute("href", resolveWebManifestHref(resolvedLanguage));
    }
  }

  if (options?.updateTitleWhenNoPageHead !== false && activePageHeadEntries.size === 0) {
    doc.title = defaultTitle;
  }
}

export function registerPageHeadTitle(
  id: TPageHeadId,
  title: string | undefined,
  doc: Pick<TMetadataDocument, "title">,
  t: (key: string) => string
): void {
  activePageHeadEntries.set(id, title);
  applyActivePageHeadTitle(doc, t);
}

export function unregisterPageHeadTitle(
  id: TPageHeadId,
  doc: Pick<TMetadataDocument, "title">,
  t: (key: string) => string
): void {
  activePageHeadEntries.delete(id);
  applyActivePageHeadTitle(doc, t);
}
