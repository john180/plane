/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

export type TAdminHeadId = symbol | string;

export type TAdminMetadataElement = {
  setAttribute: (name: string, value: string) => void;
};

export type TAdminMetadataDocument = {
  title: string;
  documentElement?: { lang?: string };
  head?: { appendChild: (node: never) => unknown } | null;
  createElement?: (tagName: "meta") => TAdminMetadataElement;
  querySelector: (selector: string) => TAdminMetadataElement | null;
};

export const ADMIN_MANIFEST_FILE_EN = "site.webmanifest.json";
export const ADMIN_MANIFEST_FILE_ZH_CN = "site.webmanifest.zh-CN.json";

export const ADMIN_META_FALLBACKS = {
  "admin.meta.app_title": "Plane | Simple, extensible, open-source project management tool.",
  "admin.meta.app_description":
    "Open-source project management tool to manage work items, sprints, and product roadmaps with peace of mind.",
  "admin.meta.home_title": "Admin – Instance Setup & Sign-In",
  "admin.meta.home_description": "Configure your Plane instance or sign in to the admin portal.",
  "admin.meta.general_title": "General Settings - God Mode",
  "admin.meta.email_title": "Email Settings - God Mode",
  "admin.meta.authentication_title": "Authentication Settings - Plane Web",
  "admin.meta.google_auth_title": "Google Authentication - God Mode",
  "admin.meta.github_auth_title": "GitHub Authentication - God Mode",
  "admin.meta.gitlab_auth_title": "GitLab Authentication - God Mode",
  "admin.meta.gitea_auth_title": "Gitea Authentication - God Mode",
  "admin.meta.workspace_title": "Workspace Management - God Mode",
  "admin.meta.workspace_create_title": "Create Workspace - God Mode",
  "admin.meta.ai_title": "Artificial Intelligence Settings - God Mode",
  "admin.meta.image_title": "Images Settings - God Mode",
} as const;

export type TAdminMetaKey = keyof typeof ADMIN_META_FALLBACKS;

type TAdminHeadEntry = {
  title: string | undefined;
  description: string | undefined;
};

const activeAdminHeadEntries = new Map<TAdminHeadId, TAdminHeadEntry>();

export function getActiveAdminHeadCount(): number {
  return activeAdminHeadEntries.size;
}

export function resetActiveAdminHeadRegistry(): void {
  activeAdminHeadEntries.clear();
}

export function resolveAdminMetaWithTranslator(
  key: TAdminMetaKey,
  t: (k: string) => string,
  hasKey?: (k: string) => boolean
): string {
  const fallback = ADMIN_META_FALLBACKS[key];
  if (hasKey && !hasKey(key)) {
    return fallback;
  }
  const translated = t(key);
  if (!translated || translated === key) {
    return fallback;
  }
  return translated;
}

export function normalizeBasePath(baseUrl?: string): string {
  const trimmed = (baseUrl ?? "/").trim();
  if (!trimmed || trimmed === "/") {
    return "/";
  }
  const withLeadingSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withLeadingSlash.endsWith("/") ? withLeadingSlash : `${withLeadingSlash}/`;
}

export function resolveAdminManifestHref(language?: string, baseUrl?: string): string {
  const base = normalizeBasePath(baseUrl ?? "/");
  const fileName = language === "zh-CN" ? ADMIN_MANIFEST_FILE_ZH_CN : ADMIN_MANIFEST_FILE_EN;
  return `${base}${fileName}`;
}

function getTopActiveField(field: "title" | "description"): string | undefined {
  const entries = Array.from(activeAdminHeadEntries.values());
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    const candidate = entries[i]?.[field];
    if (candidate) {
      return candidate;
    }
  }
  return undefined;
}

function upsertAdminMetaTag(
  doc: TAdminMetadataDocument,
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
    (doc.head.appendChild as (node: TAdminMetadataElement) => unknown)(meta);
  }
}

function applyActiveAdminHead(doc: TAdminMetadataDocument, t: (key: string) => string): void {
  const activeTitle = getTopActiveField("title");
  const defaultTitle = resolveAdminMetaWithTranslator("admin.meta.app_title", t);
  doc.title = activeTitle || defaultTitle;

  const activeDescription = getTopActiveField("description");
  const defaultDescription = resolveAdminMetaWithTranslator("admin.meta.app_description", t);
  const resolvedDescription = activeDescription || defaultDescription;

  upsertAdminMetaTag(doc, "name", "description", resolvedDescription);
  upsertAdminMetaTag(doc, "property", "og:description", resolvedDescription);
}

export function syncDefaultAdminMetadata(
  doc: TAdminMetadataDocument,
  t: (key: string) => string,
  options?: { updateTitleWhenNoActiveHead?: boolean; language?: string; baseUrl?: string }
): void {
  const defaultTitle = resolveAdminMetaWithTranslator("admin.meta.app_title", t);
  const defaultDescription = resolveAdminMetaWithTranslator("admin.meta.app_description", t);
  const activeDescription = getTopActiveField("description");
  const resolvedDescription = activeDescription || defaultDescription;

  const metaUpdates: Array<["name" | "property", string, string]> = [
    ["name", "description", resolvedDescription],
    ["property", "og:title", defaultTitle],
    ["property", "og:description", resolvedDescription],
  ];

  for (const [attrName, attrValue, content] of metaUpdates) {
    upsertAdminMetaTag(doc, attrName, attrValue, content);
  }

  const resolvedLanguage = options?.language ?? doc.documentElement?.lang;
  if (resolvedLanguage) {
    const manifestLink = doc.querySelector('link[rel="manifest"]');
    if (manifestLink) {
      manifestLink.setAttribute("href", resolveAdminManifestHref(resolvedLanguage, options?.baseUrl));
    }
  }

  if (options?.updateTitleWhenNoActiveHead !== false && activeAdminHeadEntries.size === 0) {
    doc.title = defaultTitle;
  }
}

export function registerAdminDocumentTitle(
  id: TAdminHeadId,
  title: string | undefined,
  doc: TAdminMetadataDocument,
  t: (key: string) => string,
  description?: string
): void {
  activeAdminHeadEntries.set(id, { title, description });
  applyActiveAdminHead(doc, t);
}

export function unregisterAdminDocumentTitle(
  id: TAdminHeadId,
  doc: TAdminMetadataDocument,
  t: (key: string) => string
): void {
  activeAdminHeadEntries.delete(id);
  applyActiveAdminHead(doc, t);
}
