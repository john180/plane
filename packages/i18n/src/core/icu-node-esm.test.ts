/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { i18nInstance, initPromise, loadLanguageNamespace, setLanguage } from "./index";

test("Node ESM path initializes real i18next-icu with IntlMessageFormat constructor", async () => {
  await initPromise;
  const ctor = (i18nInstance as unknown as { IntlMessageFormat?: unknown }).IntlMessageFormat;
  assert.equal(typeof ctor, "function");
});

test("Node ESM path handles initial language ICU plurals and interpolation", async () => {
  await initPromise;
  await setLanguage("en");
  assert.equal(i18nInstance.t("issue.label", { count: 1 }), "Work item");
  assert.equal(i18nInstance.t("issue.label", { count: 2 }), "Work items");
  assert.equal(i18nInstance.t("blocks.property_select.member.selected_count", { count: 1 }), "1 member");
  assert.equal(i18nInstance.t("blocks.property_select.member.selected_count", { count: 5 }), "5 members");
});

test("Node ESM path handles explicit cross-language ICU plurals without mutating active language", async () => {
  await initPromise;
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
