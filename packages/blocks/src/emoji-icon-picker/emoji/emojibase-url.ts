/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

export const EMOJIBASE_ASSETS_SUBPATH = "emojibase";

const SSR_SENTINEL_ORIGIN = "http://plane.local";

type ReactRouterWindow = Window & {
  __reactRouterContext?: {
    basename?: string;
  };
};

type ImportMetaWithEnv = ImportMeta & {
  env?: {
    BASE_URL?: string;
  };
};

function stripTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47) {
    end -= 1;
  }
  return end === value.length ? value : value.slice(0, end);
}

function stripLeadingAndTrailingSlashes(value: string): string {
  let start = 0;
  let end = value.length;
  while (start < end && value.charCodeAt(start) === 47) {
    start += 1;
  }
  while (end > start && value.charCodeAt(end - 1) === 47) {
    end -= 1;
  }
  return value.slice(start, end);
}

function getPageOrigin(): string | undefined {
  if (typeof window === "undefined") return undefined;
  const { origin, protocol } = window.location;
  if (!origin || origin === "null") return undefined;
  if (protocol !== "http:" && protocol !== "https:") return undefined;
  return origin;
}

function isDisallowedWithoutOrigin(value: string): boolean {
  return (
    /^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith("//") || value.startsWith("\\\\") || value.startsWith("/\\")
  );
}

function resolveSameOriginPath(
  rawBase: string | undefined,
  pageOrigin: string | undefined,
  mode: "prefix" | "baseHref"
): string | undefined {
  if (typeof rawBase !== "string") return undefined;
  const trimmed = rawBase.trim();
  if (!trimmed) return undefined;
  if (!pageOrigin && isDisallowedWithoutOrigin(trimmed)) return undefined;

  const referenceOrigin = pageOrigin ?? SSR_SENTINEL_ORIGIN;
  let parsed: URL;
  try {
    parsed = new URL(trimmed, referenceOrigin);
  } catch {
    return undefined;
  }

  if (parsed.origin !== referenceOrigin) return undefined;
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return undefined;

  if (mode === "baseHref") {
    try {
      const resolved = new URL(EMOJIBASE_ASSETS_SUBPATH, parsed);
      if (resolved.origin !== referenceOrigin) return undefined;
      return stripTrailingSlashes(resolved.pathname) || `/${EMOJIBASE_ASSETS_SUBPATH}`;
    } catch {
      return undefined;
    }
  }

  const normalizedBase = stripLeadingAndTrailingSlashes(parsed.pathname);
  return normalizedBase ? `/${normalizedBase}/${EMOJIBASE_ASSETS_SUBPATH}` : undefined;
}

function readReactRouterBasename(): string | undefined {
  if (typeof window === "undefined") return undefined;
  const basename = (window as ReactRouterWindow).__reactRouterContext?.basename;
  if (typeof basename !== "string") return undefined;
  const trimmed = basename.trim();
  return trimmed && trimmed !== "/" ? trimmed : undefined;
}

function readDocumentBaseHref(): string | undefined {
  if (typeof document === "undefined") return undefined;
  const baseHref = document.querySelector("base[href]")?.getAttribute("href");
  if (typeof baseHref !== "string") return undefined;
  const trimmed = baseHref.trim();
  return trimmed || undefined;
}

function readViteBaseUrl(): string | undefined {
  const baseUrl = (import.meta as ImportMetaWithEnv).env?.BASE_URL;
  if (typeof baseUrl !== "string") return undefined;
  const trimmed = baseUrl.trim();
  if (!trimmed || trimmed === "/" || trimmed === "./" || trimmed === ".") return undefined;
  return trimmed;
}

export type EmojibaseUrlSources = {
  pageOrigin?: string;
  routerBasename?: string;
  documentBaseHref?: string;
  viteBaseUrl?: string;
};

/**
 * Pure resolver used by `resolveEmojibaseUrl()` to enforce strictly same-origin resolution
 * across all candidate base sources (React Router `basename`, `<base href>`, Vite `BASE_URL`).
 */
export function resolveEmojibaseUrlFromSources(sources: EmojibaseUrlSources): string {
  const { pageOrigin, routerBasename, documentBaseHref, viteBaseUrl } = sources;

  const targetPath =
    resolveSameOriginPath(routerBasename, pageOrigin, "prefix") ??
    resolveSameOriginPath(documentBaseHref, pageOrigin, "baseHref") ??
    resolveSameOriginPath(viteBaseUrl, pageOrigin, "prefix") ??
    `/${EMOJIBASE_ASSETS_SUBPATH}`;

  return pageOrigin ? `${pageOrigin}${targetPath}` : targetPath;
}

/**
 * Resolves the strictly same-origin self-hosted base URL for frimousse emojibase JSON files
 * (`${url}/${locale}/data.json` and `${url}/${locale}/messages.json`), preserving
 * compatibility with non-root deployments (`basename`, `<base href>`, or Vite `base`) while
 * rejecting cross-origin configurations and anchoring to `window.location.origin` so an
 * external `<base href>` cannot redirect requests off-origin.
 */
export function resolveEmojibaseUrl(): string {
  return resolveEmojibaseUrlFromSources({
    pageOrigin: getPageOrigin(),
    routerBasename: readReactRouterBasename(),
    documentBaseHref: readDocumentBaseHref(),
    viteBaseUrl: readViteBaseUrl(),
  });
}
