/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { i18nInstance } from "@plane/i18n";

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

export type TWebMetaI18nLike = {
  isInitialized?: boolean;
  t: (key: string) => string;
  exists?: (key: string) => boolean;
};

export type TWebMetaDescriptor =
  | { title: string }
  | { name: string; content: string }
  | { property: string; content: string };

export const WEB_MANIFEST_HREF_EN = "/site.webmanifest.json";
export const WEB_MANIFEST_HREF_ZH_CN = "/site.webmanifest.zh-CN.json";

const WEB_META_KEYWORDS =
  "software development, plan, ship, software, accelerate, code management, release management, project management, work item tracking, agile, scrum, kanban, collaboration";

const WEB_META_FALLBACKS = {
  "web_shell.app.default_title": "Plane | Simple, extensible, open-source project management tool.",
  "web_shell.app.default_description":
    "Open-source project management tool to manage work items, cycles, and product roadmaps easily",
  "web_shell.app.default_image_alt": "Plane - Modern project management",
  "web_shell.app.not_found_title": "404 - Page Not Found",
  "app_metadata.web.routes.onboarding_title": "Onboarding",
  "app_metadata.web.routes.create_workspace_title": "Create Workspace",
  "app_metadata.web.routes.invitations_title": "Invitations",
  "app_metadata.web.routes.workspace_invitations_title": "Workspace Invitations",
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

export function resolveWebMetaText(key: TWebMetaFallbackKey, i18n: TWebMetaI18nLike = i18nInstance): string {
  const fallback = WEB_META_FALLBACKS[key];
  if (i18n.isInitialized === false) {
    return fallback;
  }
  return resolveMetaTranslation(
    (k) => i18n.t(k),
    key,
    fallback,
    i18n.exists ? (k) => Boolean(i18n.exists?.(k)) : undefined
  );
}

export function buildWebRouteTitleMeta(
  key: TWebMetaFallbackKey,
  i18n: TWebMetaI18nLike = i18nInstance
): TWebMetaDescriptor[] {
  return [{ title: resolveWebMetaText(key, i18n) }];
}

export function buildWebRootMeta(ogImage: string, i18n: TWebMetaI18nLike = i18nInstance): TWebMetaDescriptor[] {
  const appTitle = resolveWebMetaText("web_shell.app.default_title", i18n);
  const appDescription = resolveWebMetaText("web_shell.app.default_description", i18n);
  const imageAlt = resolveWebMetaText("web_shell.app.default_image_alt", i18n);

  return [
    { title: appTitle },
    { name: "description", content: appDescription },
    { property: "og:title", content: appTitle },
    { property: "og:description", content: appDescription },
    { property: "og:image", content: ogImage },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:image:alt", content: imageAlt },
    { name: "keywords", content: WEB_META_KEYWORDS },
    { name: "twitter:site", content: "@planepowers" },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:image", content: ogImage },
    { name: "twitter:image:width", content: "1200" },
    { name: "twitter:image:height", content: "630" },
    { name: "twitter:image:alt", content: imageAlt },
  ];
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
