/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { build } from "tsdown";
import { NAMESPACES } from "../src/constants/namespaces";
import en from "../src/locales/en/auth.json";
import zhCN from "../src/locales/zh-CN/auth.json";

test("the built package loads every namespace and translates the login page in both languages", async (t) => {
  // Use an isolated build so neither Vite's source aliases nor an existing dist can mask missing chunks.
  const outDir = await mkdtemp(join(process.cwd(), ".i18n-bundle-"));
  t.after(() => rm(outDir, { recursive: true, force: true }));
  await build({ outDir, dts: false, exports: false, report: false });
  const { i18nInstance, initPromise, setLanguage }: typeof import("../src") = await import(
    pathToFileURL(join(outDir, "index.js")).href
  );
  await initPromise;

  function assertLocale(locale: "en" | "zh-CN") {
    assert.equal(i18nInstance.language, locale);
    for (const ns of NAMESPACES) {
      assert.ok(i18nInstance.hasResourceBundle(locale, ns), `Missing ${locale}/${ns}`);
    }
    const { auth } = locale === "en" ? en : zhCN;
    assert.equal(i18nInstance.t("auth.common.no_auth_methods.header"), auth.common.no_auth_methods.header);
    assert.equal(i18nInstance.t("auth.common.no_auth_methods.sub_header"), auth.common.no_auth_methods.sub_header);
    assert.equal(i18nInstance.t("auth.footer.tagline"), auth.footer.tagline);
  }

  assertLocale("en");
  await setLanguage("zh-CN");
  assertLocale("zh-CN");
  await setLanguage("en");
  assertLocale("en");
});
