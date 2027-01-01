/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin, ResolvedConfig } from "vite";

const EMOJIBASE_URL_PREFIX = "/emojibase";
const ALLOWED_LOCALES = ["en", "zh"] as const;
const ALLOWED_FILES = ["data.json", "messages.json"] as const;
const ALLOWED_ASSET_PATTERN = /^\/emojibase\/(en|zh)\/(data|messages)\.json$/;

type CachedAsset = {
  body: Buffer;
  etag: string;
};

const require = createRequire(import.meta.url);

function loadEmojibaseAssets(): Map<string, CachedAsset> {
  const assets = new Map<string, CachedAsset>();
  for (const locale of ALLOWED_LOCALES) {
    for (const file of ALLOWED_FILES) {
      const relativeKey = `${locale}/${file}`;
      const resolvedPath = require.resolve(`emojibase-data/${relativeKey}`);
      const body = fs.readFileSync(resolvedPath);
      const hash = crypto.createHash("sha256").update(body).digest("hex").slice(0, 16);
      assets.set(relativeKey, {
        body,
        etag: `"${hash}"`,
      });
    }
  }
  return assets;
}

function normalizeBasePrefix(base: string): string {
  const trimmed = base.trim();
  if (!trimmed || trimmed === "/" || trimmed === "./" || trimmed === ".") {
    return "";
  }
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      return normalizeBasePrefix(new URL(trimmed).pathname);
    } catch {
      return "";
    }
  }
  return `/${trimmed.replace(/^\/+|\/+$/g, "")}`;
}

function createEmojibaseMiddleware(
  assets: Map<string, CachedAsset>,
  basePrefix: string
): (req: IncomingMessage, res: ServerResponse, next: () => void) => void {
  const prefixedMount = `${basePrefix}${EMOJIBASE_URL_PREFIX}`;

  return (req, res, next) => {
    if (!req.url) {
      next();
      return;
    }

    const rawPathname = req.url.split("?")[0] ?? "";
    let pathname: string;
    try {
      pathname = decodeURIComponent(rawPathname);
    } catch {
      next();
      return;
    }

    if (pathname !== prefixedMount && !pathname.startsWith(`${prefixedMount}/`)) {
      next();
      return;
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      res.statusCode = 405;
      res.setHeader("Allow", "GET, HEAD");
      res.end();
      return;
    }

    const relativePathname = basePrefix ? pathname.slice(basePrefix.length) : pathname;
    const match = ALLOWED_ASSET_PATTERN.exec(relativePathname);
    if (!match) {
      res.statusCode = 404;
      res.end();
      return;
    }

    const assetKey = `${match[1]}/${match[2]}.json`;
    const asset = assets.get(assetKey);
    if (!asset) {
      res.statusCode = 404;
      res.end();
      return;
    }

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.setHeader("ETag", asset.etag);

    if (req.headers["if-none-match"] === asset.etag) {
      res.statusCode = 304;
      res.end();
      return;
    }

    res.statusCode = 200;
    res.setHeader("Content-Length", String(asset.body.length));
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    res.end(asset.body);
  };
}

/**
 * Exposes ONLY the required `emojibase-data` JSON files (`en` and `zh` `data.json` & `messages.json`)
 * under `${base}emojibase/{locale}/{file}.json` in both dev/preview servers and the production client bundle.
 */
export function emojibaseAssetsPlugin(): Plugin {
  let resolvedBase = "/";
  let isSsrBuild = false;
  let cachedAssets: Map<string, CachedAsset> | null = null;

  const getAssets = (): Map<string, CachedAsset> => {
    cachedAssets ??= loadEmojibaseAssets();
    return cachedAssets;
  };

  return {
    name: "plane-emojibase-assets",
    configResolved(config: ResolvedConfig) {
      resolvedBase = config.base;
      isSsrBuild = Boolean(config.build.ssr);
    },
    configureServer(server) {
      const middleware = createEmojibaseMiddleware(getAssets(), normalizeBasePrefix(resolvedBase));
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      const middleware = createEmojibaseMiddleware(getAssets(), normalizeBasePrefix(resolvedBase));
      server.middlewares.use(middleware);
    },
    generateBundle() {
      const env = (
        this as { environment?: { name?: string; config?: { consumer?: string; build?: { ssr?: unknown } } } }
      ).environment;
      if (isSsrBuild || env?.name === "ssr" || env?.config?.consumer === "server" || Boolean(env?.config?.build?.ssr)) {
        return;
      }
      for (const [relativeKey, asset] of getAssets().entries()) {
        this.emitFile({
          type: "asset",
          fileName: `emojibase/${relativeKey}`,
          source: asset.body,
        });
      }
    },
  };
}
