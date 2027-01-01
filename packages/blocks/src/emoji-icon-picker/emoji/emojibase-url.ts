/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

export const EMOJIBASE_ASSETS_SUBPATH = "emojibase";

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

function joinBasePath(basePath: string, subpath: string): string {
  const trimmed = basePath.trim();
  if (!trimmed || trimmed === "/") {
    return `/${subpath}`;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return `${stripTrailingSlashes(trimmed)}/${subpath}`;
  }
  const normalizedBase = stripLeadingAndTrailingSlashes(trimmed);
  return normalizedBase ? `/${normalizedBase}/${subpath}` : `/${subpath}`;
}

function readReactRouterBasename(): string | undefined {
  if (typeof window === "undefined") return undefined;
  const basename = (window as ReactRouterWindow).__reactRouterContext?.basename;
  if (typeof basename !== "string") return undefined;
  const trimmed = basename.trim();
  return trimmed && trimmed !== "/" ? trimmed : undefined;
}

function readDocumentBaseUrl(): string | undefined {
  if (typeof document === "undefined") return undefined;
  const baseElement = document.querySelector("base[href]");
  if (!baseElement) return undefined;
  try {
    const resolved = new URL(EMOJIBASE_ASSETS_SUBPATH, document.baseURI);
    if (typeof window !== "undefined" && resolved.origin === window.location.origin) {
      return stripTrailingSlashes(resolved.pathname);
    }
    return stripTrailingSlashes(resolved.href);
  } catch {
    return undefined;
  }
}

function readViteBaseUrl(): string | undefined {
  const baseUrl = (import.meta as ImportMetaWithEnv).env?.BASE_URL;
  if (typeof baseUrl !== "string") return undefined;
  const trimmed = baseUrl.trim();
  if (!trimmed || trimmed === "/" || trimmed === "./" || trimmed === ".") return undefined;
  return trimmed;
}

/**
 * Resolves the same-origin self-hosted base URL for frimousse emojibase JSON files
 * (`${url}/${locale}/data.json` and `${url}/${locale}/messages.json`), preserving
 * compatibility with non-root deployments (`basename`, `<base href>`, or Vite `base`).
 */
export function resolveEmojibaseUrl(overrideUrl?: string): string {
  if (typeof overrideUrl === "string" && overrideUrl.trim().length > 0) {
    return stripTrailingSlashes(overrideUrl.trim());
  }

  const routerBasename = readReactRouterBasename();
  if (routerBasename) {
    return joinBasePath(routerBasename, EMOJIBASE_ASSETS_SUBPATH);
  }

  const documentBaseUrl = readDocumentBaseUrl();
  if (documentBaseUrl) {
    return documentBaseUrl;
  }

  const viteBaseUrl = readViteBaseUrl();
  if (viteBaseUrl) {
    return joinBasePath(viteBaseUrl, EMOJIBASE_ASSETS_SUBPATH);
  }

  return `/${EMOJIBASE_ASSETS_SUBPATH}`;
}
