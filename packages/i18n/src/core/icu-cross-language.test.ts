/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { afterEach, describe, expect, it, vi } from "vitest";
import { i18nInstance, initPromise, loadLanguageNamespace, setLanguage } from "./index";
import { translate } from "./translate";

describe("real i18next-icu plugin: initial language, cross-language plurals, interpolation, cold start & on-demand loading", () => {
  const originalNavigator = globalThis.navigator;
  const originalWindow = globalThis.window;

  afterEach(async () => {
    Object.defineProperty(globalThis, "navigator", {
      value: originalNavigator,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "window", {
      value: originalWindow,
      configurable: true,
      writable: true,
    });
    await setLanguage("en");
  });

  it("attaches the real IntlMessageFormat constructor without custom fallback", async () => {
    await initPromise;
    const intlMessageFormat = (i18nInstance as unknown as { IntlMessageFormat?: unknown }).IntlMessageFormat;
    expect(typeof intlMessageFormat).toBe("function");
  });

  it("handles initial language ICU plurals and interpolation in en and zh-CN", async () => {
    await initPromise;
    await setLanguage("en");

    expect(i18nInstance.t("issue.label", { count: 1 })).toBe("Work item");
    expect(i18nInstance.t("issue.label", { count: 2 })).toBe("Work items");
    expect(translate("blocks.property_select.member.selected_count", { count: 1 })).toBe("1 member");
    expect(translate("blocks.property_select.member.selected_count", { count: 3 })).toBe("3 members");
    expect(translate("blocks.emoji_reaction.users_more", { users: "Alice, Bob", count: 2 })).toBe(
      "Alice, Bob and 2 more"
    );

    await setLanguage("zh-CN");

    expect(i18nInstance.t("issue.label", { count: 1 })).toBe("工作项");
    expect(i18nInstance.t("issue.label", { count: 2 })).toBe("工作项");
    expect(translate("blocks.property_select.member.selected_count", { count: 1 })).toBe("1 名成员");
    expect(translate("blocks.property_select.member.selected_count", { count: 3 })).toBe("3 名成员");
    expect(translate("blocks.emoji_reaction.users_more", { users: "张三、Alice", count: 2 })).toBe(
      "张三、Alice，另有 2 人"
    );
  });

  it("respects explicit cross-language lng option for ICU plurals and interpolation without mutating global language", async () => {
    await initPromise;
    await setLanguage("zh-CN");
    await loadLanguageNamespace("en", "work-item");

    expect(i18nInstance.language).toBe("zh-CN");
    // Exact reproduction: active UI language is zh-CN, explicit lng: "en" must use English plural rules
    expect(i18nInstance.t("issue.label", { lng: "en", count: 1 })).toBe("Work item");
    expect(i18nInstance.t("issue.label", { lng: "en", count: 2 })).toBe("Work items");
    expect(i18nInstance.t("blocks.property_select.member.selected_count", { lng: "en", count: 1 })).toBe("1 member");
    expect(i18nInstance.t("blocks.property_select.member.selected_count", { lng: "en", count: 4 })).toBe("4 members");
    expect(i18nInstance.t("blocks.emoji_reaction.tooltip", { lng: "en", emoji: "👍", users: "张三, Alice" })).toBe(
      "👍: 张三, Alice"
    );
    // Active language remains zh-CN and returns zh-CN translations
    expect(i18nInstance.language).toBe("zh-CN");
    expect(i18nInstance.t("issue.label", { count: 1 })).toBe("工作项");

    // Reverse direction: active language en, explicit lng: "zh-CN"
    await setLanguage("en");
    await loadLanguageNamespace("zh-CN", "work-item");

    expect(i18nInstance.language).toBe("en");
    expect(i18nInstance.t("issue.label", { lng: "zh-CN", count: 1 })).toBe("工作项");
    expect(i18nInstance.t("blocks.property_select.member.selected_count", { lng: "zh-CN", count: 2 })).toBe("2 名成员");
    expect(i18nInstance.t("blocks.emoji_reaction.tooltip", { lng: "zh-CN", emoji: "👍", users: "张三、Alice" })).toBe(
      "👍：张三、Alice"
    );
    expect(i18nInstance.language).toBe("en");
    expect(i18nInstance.t("issue.label", { count: 1 })).toBe("Work item");
  });

  it("supports zh-CN cold start with on-demand English namespace loading and cross-language singular/plural formatting", async () => {
    vi.resetModules();
    Object.defineProperty(globalThis, "window", {
      value: {},
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "navigator", {
      value: { languages: ["zh-CN"], language: "zh-CN" },
      configurable: true,
      writable: true,
    });

    const fresh = await import("./instance");
    await fresh.initPromise;

    expect(typeof (fresh.i18nInstance as unknown as { IntlMessageFormat?: unknown }).IntlMessageFormat).toBe(
      "function"
    );
    expect(fresh.i18nInstance.language).toBe("zh-CN");
    expect(fresh.i18nInstance.t("issue.label", { count: 1 })).toBe("工作项");
    // On zh-CN cold start, explicit lng: "en" must immediately use English singular/plural rules
    expect(fresh.i18nInstance.t("issue.label", { lng: "en", count: 1 })).toBe("Work item");
    expect(fresh.i18nInstance.t("issue.label", { lng: "en", count: 2 })).toBe("Work items");

    // Calling loadLanguageNamespace on an already-available fallback bundle is a safe no-op
    await fresh.loadLanguageNamespace("en", "work-item");

    expect(fresh.i18nInstance.language).toBe("zh-CN");
    expect(fresh.i18nInstance.hasResourceBundle("en", "work-item")).toBe(true);
    expect(fresh.i18nInstance.t("issue.label", { lng: "en", count: 1 })).toBe("Work item");
    expect(fresh.i18nInstance.t("issue.label", { lng: "en", count: 2 })).toBe("Work items");
    expect(fresh.i18nInstance.t("issue.label", { count: 1 })).toBe("工作项");
  });

  it("supports en cold start with on-demand zh-CN namespace loading without cache pollution", async () => {
    vi.resetModules();
    Object.defineProperty(globalThis, "window", {
      value: {},
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "navigator", {
      value: { languages: ["en-US"], language: "en-US" },
      configurable: true,
      writable: true,
    });

    const fresh = await import("./instance");
    await fresh.initPromise;

    expect(fresh.i18nInstance.language).toBe("en");
    expect(fresh.i18nInstance.hasResourceBundle("zh-CN", "work-item")).toBe(false);
    expect(fresh.i18nInstance.t("issue.label", { count: 1 })).toBe("Work item");
    expect(fresh.i18nInstance.t("issue.label", { count: 2 })).toBe("Work items");

    await fresh.loadLanguageNamespace("zh-CN", "work-item");

    expect(fresh.i18nInstance.language).toBe("en");
    expect(fresh.i18nInstance.hasResourceBundle("zh-CN", "work-item")).toBe(true);
    expect(fresh.i18nInstance.t("issue.label", { lng: "zh-CN", count: 1 })).toBe("工作项");
    expect(fresh.i18nInstance.t("issue.label", { count: 1 })).toBe("Work item");
    expect(fresh.i18nInstance.t("issue.label", { count: 2 })).toBe("Work items");
  });
});
