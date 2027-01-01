/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { getLocalDevRedirect } from "./dev-server";

const env = { VITE_WEB_BASE_URL: "http://localhost:3000", VITE_API_BASE_URL: "http://localhost:8000" };
const request = {
  method: "GET",
  url: "/?next_path=%2Fworkspace%2F",
  headers: { host: "127.0.0.1:3000", accept: "text/html,application/xhtml+xml" },
};

test("local login navigation preserves the path and query on the configured localhost origin", () => {
  assert.equal(getLocalDevRedirect(request, env), "http://localhost:3000/?next_path=%2Fworkspace%2F");
  const location = getLocalDevRedirect({ ...request, url: "//example.org/path" }, env);
  assert.equal(new URL(location!).origin, env.VITE_WEB_BASE_URL);
});

test("leaves non-navigation requests and unrelated hosts alone", () => {
  assert.equal(getLocalDevRedirect({ ...request, method: "POST" }, env), undefined);
  for (const host of ["localhost:3000", "127.0.0.1:3100", "example.org"]) {
    assert.equal(getLocalDevRedirect({ ...request, headers: { ...request.headers, host } }, env), undefined);
  }
  const headers = { ...request.headers, accept: "application/json, text/plain, */*" };
  assert.equal(getLocalDevRedirect({ ...request, url: "/api/instances/", headers }, env), undefined);
});

test("respects same-origin and custom API settings", () => {
  for (const api of ["", "http://127.0.0.1:8000", "http://localhost.example.org"]) {
    assert.equal(getLocalDevRedirect(request, { ...env, VITE_API_BASE_URL: api }), undefined);
  }
});
