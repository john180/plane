/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { createInstance } from "i18next";
import ICU from "i18next-icu";
import { describe, expect, it } from "vitest";
import enAuth from "../locales/en/auth.json";
import zhCnAuth from "../locales/zh-CN/auth.json";

async function createZhCnAuthI18n(zhOverride?: Record<string, unknown>) {
  const instance = createInstance();
  await instance.use(ICU).init({
    lng: "zh-CN",
    fallbackLng: "en",
    ns: ["auth"],
    defaultNS: "auth",
    keySeparator: ".",
    nsSeparator: false,
    interpolation: { escapeValue: false },
    returnNull: false,
    returnEmptyString: false,
    returnObjects: false,
    resources: {
      en: { auth: enAuth },
      "zh-CN": { auth: zhOverride ?? zhCnAuth },
    },
  });
  return instance;
}

describe("zh-CN auth linked error messages (5030, 5180, 5185)", () => {
  it("renders natural combined Chinese text without English ' now.' fallback", async () => {
    const i18n = await createZhCnAuthI18n();
    const renderLinked = (code: "5030" | "5180" | "5185" | "5060") => {
      const prefix = i18n.t(`auth.errors.${code}.message.prefix`);
      const link = i18n.t(`auth.errors.${code}.message.link`);
      const suffix = i18n.t(`auth.errors.${code}.message.suffix`);
      return { prefix, link, suffix, combined: `${prefix}${link}${suffix}` };
    };

    const err5030 = renderLinked("5030");
    expect(err5030.suffix).toBe("。");
    expect(err5030.combined).toBe("您的账号已注册。立即登录。");
    expect(err5030.combined).not.toMatch(/\bnow\b/i);

    const err5180 = renderLinked("5180");
    expect(err5180.suffix).toBe("。");
    expect(err5180.combined).toBe("管理员用户已存在。立即登录。");
    expect(err5180.combined).not.toMatch(/\bnow\b/i);

    const err5185 = renderLinked("5185");
    expect(err5185.suffix).toBe("。");
    expect(err5185.combined).toBe("管理员用户不存在。立即登录。");
    expect(err5185.combined).not.toMatch(/\bnow\b/i);

    const err5060 = renderLinked("5060");
    expect(err5060.combined).toBe("未找到账号。创建账号即可开始使用。");
  });

  it("preserves returnEmptyString: false + fallbackLng: 'en' behavior so empty suffixes would fall back", async () => {
    const brokenZh = structuredClone(zhCnAuth);
    brokenZh.auth.errors["5030"].message.suffix = "";

    const i18n = await createZhCnAuthI18n(brokenZh);
    expect(i18n.t("auth.errors.5030.message.suffix")).toBe(" now.");
  });
});
