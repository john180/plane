/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { build } from "tsdown";

let outDir: string;
let i18nModule: typeof import("../index");

before(async () => {
  // Build an isolated ESM bundle so `import.meta.glob` is lowered by tsdown and
  // Node ESM loads the real built output without relying on a pre-existing dist/.
  outDir = await mkdtemp(join(process.cwd(), ".i18n-icu-esm-"));
  await build({ outDir, dts: false, exports: false, report: false });
  i18nModule = await import(pathToFileURL(join(outDir, "index.js")).href);
  await i18nModule.initPromise;
});

after(async () => {
  if (outDir) {
    await rm(outDir, { recursive: true, force: true });
  }
});

test("Node ESM path initializes real i18next-icu with IntlMessageFormat constructor", async () => {
  const { i18nInstance } = i18nModule;
  const ctor = (i18nInstance as unknown as { IntlMessageFormat?: unknown }).IntlMessageFormat;
  assert.equal(typeof ctor, "function");
});

test("Node ESM path handles initial language ICU plurals and interpolation", async () => {
  const { i18nInstance, setLanguage } = i18nModule;
  await setLanguage("en");
  assert.equal(i18nInstance.t("issue.label", { count: 1 }), "Work item");
  assert.equal(i18nInstance.t("issue.label", { count: 2 }), "Work items");
  assert.equal(i18nInstance.t("blocks.property_select.member.selected_count", { count: 1 }), "1 member");
  assert.equal(i18nInstance.t("blocks.property_select.member.selected_count", { count: 5 }), "5 members");
});

test("Node ESM path handles explicit cross-language ICU plurals without mutating active language", async () => {
  const { i18nInstance, loadLanguageNamespace, setLanguage } = i18nModule;
  await setLanguage("zh-CN");
  await loadLanguageNamespace("en", "work-item");

  assert.equal(i18nInstance.language, "zh-CN");
  assert.equal(i18nInstance.t("issue.label", { count: 1 }), "工作项");
  assert.equal(i18nInstance.t("issue.label", { lng: "en", count: 1 }), "Work item");
  assert.equal(i18nInstance.t("issue.label", { lng: "en", count: 2 }), "Work items");
  assert.equal(i18nInstance.t("blocks.property_select.member.selected_count", { lng: "en", count: 1 }), "1 member");
  assert.equal(i18nInstance.t("blocks.property_select.member.selected_count", { lng: "en", count: 3 }), "3 members");
  assert.equal(i18nInstance.language, "zh-CN");

  await setLanguage("en");
  await loadLanguageNamespace("zh-CN", "work-item");
  assert.equal(i18nInstance.t("issue.label", { lng: "zh-CN", count: 1 }), "工作项");
  assert.equal(i18nInstance.t("issue.label", { count: 1 }), "Work item");
});
