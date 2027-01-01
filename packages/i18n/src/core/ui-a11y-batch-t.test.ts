/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { beforeEach, describe, expect, it } from "vitest";
import { NAMESPACES } from "../constants/namespaces";
import enUiA11y from "../locales/en/ui-a11y.json";
import zhUiA11y from "../locales/zh-CN/ui-a11y.json";
import { i18nInstance, initPromise, setLanguage } from "./index";

describe("Batch T ui-a11y namespace and target-language toast translations", () => {
  beforeEach(async () => {
    await initPromise;
    await setLanguage("en");
  });

  it("registers ui-a11y in NAMESPACES with strict en and zh-CN key parity", () => {
    expect(NAMESPACES).toContain("ui-a11y");
    expect(Object.keys(zhUiA11y)).toEqual(Object.keys(enUiA11y));
    expect(Object.keys(zhUiA11y.ui_a11y)).toEqual(Object.keys(enUiA11y.ui_a11y));
    expect(Object.keys(zhUiA11y.ui_a11y.power_k)).toEqual(Object.keys(enUiA11y.ui_a11y.power_k));
    expect(Object.keys(zhUiA11y.ui_a11y.toast)).toEqual(Object.keys(enUiA11y.ui_a11y.toast));
  });

  it("switches Power K suggestions and Toast notifications labels across en -> zh-CN -> en", async () => {
    expect(i18nInstance.t("ui_a11y.power_k.suggestions")).toBe("Suggestions");
    expect(i18nInstance.t("ui_a11y.toast.notifications")).toBe("Notifications");
    expect(i18nInstance.t("close")).toBe("Close");

    await setLanguage("zh-CN");
    expect(i18nInstance.t("ui_a11y.power_k.suggestions")).toBe("命令建议");
    expect(i18nInstance.t("ui_a11y.toast.notifications")).toBe("通知");
    expect(i18nInstance.t("close")).toBe("关闭");

    await setLanguage("en");
    expect(i18nInstance.t("ui_a11y.power_k.suggestions")).toBe("Suggestions");
    expect(i18nInstance.t("ui_a11y.toast.notifications")).toBe("Notifications");
    expect(i18nInstance.t("close")).toBe("Close");
  });

  it("resolves target-language toast titles and messages immediately after setLanguage", async () => {
    await setLanguage("zh-CN");
    expect(i18nInstance.t("success", { lng: "zh-CN" })).toBe("成功");
    expect(i18nInstance.t("management.profile.preferences.toasts.language_updated", { lng: "zh-CN" })).toBe(
      "语言已成功更新。"
    );
    expect(i18nInstance.t("toast.success", { lng: "zh-CN" })).toBe("成功！");
    expect(i18nInstance.t("power_k.preferences_actions.toast.generic.success", { lng: "zh-CN" })).toBe(
      "偏好设置更新成功。"
    );

    await setLanguage("en");
    expect(i18nInstance.t("success", { lng: "en" })).toBe("Success");
    expect(i18nInstance.t("management.profile.preferences.toasts.language_updated", { lng: "en" })).toBe(
      "Language updated successfully."
    );
    expect(i18nInstance.t("toast.success", { lng: "en" })).toBe("Success!");
    expect(i18nInstance.t("power_k.preferences_actions.toast.generic.success", { lng: "en" })).toBe(
      "Preferences updated successfully."
    );
  });
});
