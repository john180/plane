/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { IncomingMessage } from "node:http";

// Vite advertises 127.0.0.1, but the local API and its login redirect use localhost.
// Keep browser navigations on the configured site so the API can set its cookies.
export function getLocalDevRedirect(
  { method, url, headers }: Pick<IncomingMessage, "method" | "url" | "headers">,
  env: Record<string, string>
): string | undefined {
  if (method !== "GET" || !headers.accept?.includes("text/html") || !url?.startsWith("/")) return;
  const port = /^127\.0\.0\.1:(\d+)$/.exec(headers.host ?? "")?.[1];
  if (!port || env.VITE_WEB_BASE_URL !== `http://localhost:${port}`) return;
  if (!/^http:\/\/localhost(:\d+)?\/?$/.test(env.VITE_API_BASE_URL ?? "")) return;
  return `${env.VITE_WEB_BASE_URL}${url}`;
}
