/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { IProjectMemberDisplayProperties } from "@plane/constants";
import type { TLoginMediums } from "@plane/types";
import { EUserWorkspaceRoles } from "@plane/types";
import enCommon from "../../../packages/i18n/src/locales/en/common.json";
import enRoleAuth from "../../../packages/i18n/src/locales/en/role-auth.json";
import zhCommon from "../../../packages/i18n/src/locales/zh-CN/common.json";
import zhRoleAuth from "../../../packages/i18n/src/locales/zh-CN/role-auth.json";
import {
  getLocalizedLoginMediumLabel,
  getLocalizedRoleLabel,
  getMemberSortDirectionLabel,
} from "./role-auth-i18n.helper";

function resolveKey(root: Record<string, unknown>, key: string): string | undefined {
  const value = key.split(".").reduce<unknown>((acc, segment) => {
    if (acc && typeof acc === "object" && Object.prototype.hasOwnProperty.call(acc, segment)) {
      return (acc as Record<string, unknown>)[segment];
    }
    return undefined;
  }, root);
  return typeof value === "string" ? value : undefined;
}

function createStrictTranslator(locale: "en" | "zh-CN") {
  const resources =
    locale === "zh-CN"
      ? [zhRoleAuth as Record<string, unknown>, zhCommon as Record<string, unknown>]
      : [enRoleAuth as Record<string, unknown>, enCommon as Record<string, unknown>];
  const calls: unknown[] = [];

  const t = (key: string): string => {
    calls.push(key);
    assert.equal(typeof key, "string", `Expected string translation key, received ${typeof key}`);
    for (const resource of resources) {
      const resolved = resolveKey(resource, key);
      if (resolved !== undefined) return resolved;
    }
    throw new Error(`Missing translation key in ${locale}: ${key}`);
  };

  return { t, calls };
}

describe("role-auth-i18n.helper", () => {
  it("localizes roles across zh-CN -> en -> zh-CN and always returns strings for invalid/unknown roles", () => {
    const zh = createStrictTranslator("zh-CN");
    const en = createStrictTranslator("en");

    assert.equal(getLocalizedRoleLabel(EUserWorkspaceRoles.ADMIN, zh.t), "管理员");
    assert.equal(getLocalizedRoleLabel(EUserWorkspaceRoles.MEMBER, zh.t), "成员");
    assert.equal(getLocalizedRoleLabel(EUserWorkspaceRoles.GUEST, zh.t), "访客");

    assert.equal(getLocalizedRoleLabel(EUserWorkspaceRoles.ADMIN, en.t), "Admin");
    assert.equal(getLocalizedRoleLabel(EUserWorkspaceRoles.MEMBER, en.t), "Member");
    assert.equal(getLocalizedRoleLabel(EUserWorkspaceRoles.GUEST, en.t), "Guest");

    assert.equal(getLocalizedRoleLabel(EUserWorkspaceRoles.ADMIN, zh.t), "管理员");

    const invalidRoles: unknown[] = [
      null,
      undefined,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      999,
      -1,
      "constructor",
      "__proto__",
      "toString",
      {},
    ];
    for (const invalidRole of invalidRoles) {
      const zhResult = getLocalizedRoleLabel(invalidRole as number | null | undefined, zh.t);
      const enResult = getLocalizedRoleLabel(invalidRole as number | null | undefined, en.t);
      assert.equal(typeof zhResult, "string");
      assert.equal(zhResult, "");
      assert.equal(typeof enResult, "string");
      assert.equal(enResult, "");
    }
  });

  it("localizes email/magic-code, preserves valid brands, and blanks unknown/prototype/invalid login mediums", () => {
    const zh = createStrictTranslator("zh-CN");
    const en = createStrictTranslator("en");

    assert.equal(getLocalizedLoginMediumLabel("email", zh.t), "邮箱");
    assert.equal(getLocalizedLoginMediumLabel("magic-code", zh.t), "验证码");
    assert.equal(getLocalizedLoginMediumLabel("email", en.t), "Email");
    assert.equal(getLocalizedLoginMediumLabel("magic-code", en.t), "Magic code");
    assert.equal(getLocalizedLoginMediumLabel("email", zh.t), "邮箱");

    // Valid third-party brand names remain unchanged across locales
    const brands: Array<[TLoginMediums, string]> = [
      ["github", "GitHub"],
      ["gitlab", "GitLab"],
      ["google", "Google"],
      ["gitea", "Gitea"],
    ];
    for (const [medium, expected] of brands) {
      assert.equal(getLocalizedLoginMediumLabel(medium, zh.t), expected);
      assert.equal(getLocalizedLoginMediumLabel(medium, en.t), expected);
    }

    // Unknown external values, prototype keys, and invalid types return empty string without calling t
    const zhCallsBefore = zh.calls.length;
    const enCallsBefore = en.calls.length;
    const invalidMediums: unknown[] = [
      "future-login",
      "sso-unknown",
      "constructor",
      "__proto__",
      "toString",
      "valueOf",
      "",
      null,
      undefined,
      123,
      {},
    ];
    for (const medium of invalidMediums) {
      const zhResult = getLocalizedLoginMediumLabel(medium as TLoginMediums | null | undefined, zh.t);
      const enResult = getLocalizedLoginMediumLabel(medium as TLoginMediums | null | undefined, en.t);
      assert.equal(typeof zhResult, "string");
      assert.equal(zhResult, "");
      assert.equal(typeof enResult, "string");
      assert.equal(enResult, "");
    }
    assert.equal(zh.calls.length, zhCallsBefore);
    assert.equal(en.calls.length, enCallsBefore);
  });

  it("localizes member sort direction endpoints across locales and handles invalid properties safely", () => {
    const zh = createStrictTranslator("zh-CN");
    const en = createStrictTranslator("en");

    assert.equal(getMemberSortDirectionLabel("role", "asc", zh.t), "访客");
    assert.equal(getMemberSortDirectionLabel("role", "desc", zh.t), "管理员");
    assert.equal(getMemberSortDirectionLabel("joining_date", "asc", zh.t), "旧");
    assert.equal(getMemberSortDirectionLabel("joining_date", "desc", zh.t), "新");
    assert.equal(getMemberSortDirectionLabel("full_name", "asc", zh.t), "A");
    assert.equal(getMemberSortDirectionLabel("full_name", "desc", zh.t), "Z");
    assert.equal(getMemberSortDirectionLabel("display_name", "asc", zh.t), "A");
    assert.equal(getMemberSortDirectionLabel("email", "desc", zh.t), "Z");

    assert.equal(getMemberSortDirectionLabel("role", "asc", en.t), "Guest");
    assert.equal(getMemberSortDirectionLabel("role", "desc", en.t), "Admin");
    assert.equal(getMemberSortDirectionLabel("joining_date", "asc", en.t), "Old");
    assert.equal(getMemberSortDirectionLabel("joining_date", "desc", en.t), "New");
    assert.equal(getMemberSortDirectionLabel("full_name", "asc", en.t), "A");
    assert.equal(getMemberSortDirectionLabel("full_name", "desc", en.t), "Z");

    const invalidProperties: unknown[] = ["constructor", "__proto__", "toString", "unknown_prop", null, undefined];
    for (const prop of invalidProperties) {
      assert.equal(getMemberSortDirectionLabel(prop as keyof IProjectMemberDisplayProperties, "asc", zh.t), "");
      assert.equal(getMemberSortDirectionLabel(prop as keyof IProjectMemberDisplayProperties, "desc", en.t), "");
    }
  });
});
