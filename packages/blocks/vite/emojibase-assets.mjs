/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";

const EMOJIBASE_PREFIX = "/emojibase";
const ALLOWED_LOCALES = ["en", "zh"];
const ALLOWED_FILES = ["data.json", "messages.json"];
const ALLOWED_ASSET_PATTERN = /^\/emojibase\/(en|zh)\/(data|messages)\.json$/;

function stripLeadingAndTrailingSlashes(value) {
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

function normalizeBasePrefix(base) {
  const trimmed = base.trim();
  if (!trimmed || trimmed === "/" || trimmed === "./" || trimmed === ".") return "";
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      return normalizeBasePrefix(new URL(trimmed).pathname);
    } catch {
      return "";
    }
  }
  const normalized = stripLeadingAndTrailingSlashes(trimmed);
  return normalized ? `/${normalized}` : "";
}

function loadEmojibaseAssets(resolveFrom) {
  const resolver = createRequire(resolveFrom ?? import.meta.url);
  const assets = new Map();
  for (const locale of ALLOWED_LOCALES) {
    for (const file of ALLOWED_FILES) {
      const relativeKey = `${locale}/${file}`;
      const body = fs.readFileSync(resolver.resolve(`emojibase-data/${relativeKey}`));
      const hash = crypto.createHash("sha256").update(body).digest("hex").slice(0, 16);
      assets.set(relativeKey, { body, etag: `"${hash}"` });
    }
  }
  return assets;
}

function createEmojibaseMiddleware(assets, basePrefix) {
  const mountPath = `${basePrefix}${EMOJIBASE_PREFIX}`;

  return (req, res, next) => {
    if (!req.url) {
      next();
      return;
    }

    let pathname;
    try {
      pathname = decodeURIComponent(req.url.split("?")[0] ?? "");
    } catch {
      next();
      return;
    }

    if (pathname !== mountPath && !pathname.startsWith(`${mountPath}/`)) {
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
    const asset = match ? assets.get(`${match[1]}/${match[2]}.json`) : undefined;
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
    res.end(req.method === "HEAD" ? undefined : asset.body);
  };
}

/**
 * Exposes only the four required `emojibase-data` JSON files (`en` and `zh` `data.json` & `messages.json`)
 * under `${base}emojibase/{locale}/{file}.json` in dev/preview servers and the production client bundle.
 */
export function emojibaseAssetsPlugin(options) {
  let resolvedBase = "/";
  let isSsrBuild = false;
  let cachedAssets = null;

  const getAssets = () => {
    cachedAssets ??= loadEmojibaseAssets(options?.resolveFrom);
    return cachedAssets;
  };

  return {
    name: "plane-emojibase-assets",
    configResolved(config) {
      resolvedBase = config.base;
      isSsrBuild = Boolean(config.build.ssr);
    },
    configureServer(server) {
      server.middlewares.use(createEmojibaseMiddleware(getAssets(), normalizeBasePrefix(resolvedBase)));
    },
    configurePreviewServer(server) {
      server.middlewares.use(createEmojibaseMiddleware(getAssets(), normalizeBasePrefix(resolvedBase)));
    },
    generateBundle() {
      const env = this.environment;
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
