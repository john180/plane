/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { NAMESPACES } from "../constants/namespaces";
import { i18nInstance, setLanguage } from "./index";

const LOCALES_DIR = path.resolve(__dirname, "../locales");
const REPO_ROOT = path.resolve(__dirname, "../../../..");
const ROLE_AUTH_HELPER_PATH = path.join(REPO_ROOT, "apps/web/helpers/role-auth-i18n.helper.ts");

type TTranslateFn = (key: string) => string;

type TRoleAuthHelperModule = {
  getLocalizedRoleLabel: (role: number | null | undefined, t: TTranslateFn) => string;
  getLocalizedLoginMediumLabel: (loginMedium: string | null | undefined, t: TTranslateFn) => string;
  getMemberSortDirectionLabel: (property: string, direction: "asc" | "desc", t: TTranslateFn) => string;
};

async function loadRoleAuthHelper(): Promise<TRoleAuthHelperModule> {
  return (await import(pathToFileURL(ROLE_AUTH_HELPER_PATH).href)) as TRoleAuthHelperModule;
}

function createStrictTranslator(): { t: TTranslateFn; receivedKeys: unknown[] } {
  const receivedKeys: unknown[] = [];
  const t: TTranslateFn = (key: string) => {
    receivedKeys.push(key);
    expect(typeof key, `translator received non-string key: ${String(key)}`).toBe("string");
    return i18nInstance.t(key);
  };
  return { t, receivedKeys };
}

function flattenObject(obj: Record<string, unknown>, prefix = ""): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      Object.assign(result, flattenObject(value as Record<string, unknown>, fullKey));
    } else if (typeof value === "string") {
      result[fullKey] = value;
    }
  }
  return result;
}

describe("Batch K: role and auth indirect enum localization regression", () => {
  const enRoleAuth = flattenObject(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "en/role-auth.json"), "utf-8")) as Record<string, unknown>
  );
  const zhRoleAuth = flattenObject(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "zh-CN/role-auth.json"), "utf-8")) as Record<string, unknown>
  );

  it("registers the dedicated role-auth namespace with strict en and zh-CN key parity", () => {
    expect(NAMESPACES).toContain("role-auth");

    const enKeys = Object.keys(enRoleAuth).toSorted();
    const zhKeys = Object.keys(zhRoleAuth).toSorted();
    expect(zhKeys).toEqual(enKeys);
    expect(enKeys).toEqual([
      "role_auth.editor.suspended_user",
      "role_auth.login_mediums.email",
      "role_auth.login_mediums.magic_code",
      "role_auth.member_sort.new",
      "role_auth.member_sort.old",
    ]);

    for (const key of zhKeys) {
      expect(zhRoleAuth[key].trim().length, `zh-CN value empty for ${key}`).toBeGreaterThan(0);
    }
  });

  it("switches role, login medium, suspended mention, member columns, and sort direction dynamically between en and zh-CN", async () => {
    await setLanguage("en");
    expect(i18nInstance.t("role_details.admin.title")).toBe("Admin");
    expect(i18nInstance.t("role_details.member.title")).toBe("Member");
    expect(i18nInstance.t("role_details.guest.title")).toBe("Guest");
    expect(i18nInstance.t("role_auth.login_mediums.email")).toBe("Email");
    expect(i18nInstance.t("role_auth.login_mediums.magic_code")).toBe("Magic code");
    expect(i18nInstance.t("role_auth.editor.suspended_user")).toBe("suspended user");
    expect(i18nInstance.t("role_auth.member_sort.old")).toBe("Old");
    expect(i18nInstance.t("role_auth.member_sort.new")).toBe("New");
    expect(i18nInstance.t("project_members.full_name")).toBe("Full name");
    expect(i18nInstance.t("project_members.display_name")).toBe("Display name");
    expect(i18nInstance.t("project_members.email")).toBe("Email");
    expect(i18nInstance.t("workspace_settings.settings.members.details.account_type")).toBe("Account type");
    expect(i18nInstance.t("project_members.joining_date")).toBe("Joining date");

    await setLanguage("zh-CN");
    expect(i18nInstance.t("role_details.admin.title")).toBe("管理员");
    expect(i18nInstance.t("role_details.member.title")).toBe("成员");
    expect(i18nInstance.t("role_details.guest.title")).toBe("访客");
    expect(i18nInstance.t("role_auth.login_mediums.email")).toBe("邮箱");
    expect(i18nInstance.t("role_auth.login_mediums.magic_code")).toBe("验证码");
    expect(i18nInstance.t("role_auth.editor.suspended_user")).toBe("已停用用户");
    expect(i18nInstance.t("role_auth.member_sort.old")).toBe("旧");
    expect(i18nInstance.t("role_auth.member_sort.new")).toBe("新");
    expect(i18nInstance.t("project_members.full_name")).toBe("全名");
    expect(i18nInstance.t("project_members.display_name")).toBe("显示名称");
    expect(i18nInstance.t("project_members.email")).toBe("邮箱");
    expect(i18nInstance.t("workspace_settings.settings.members.details.account_type")).toBe("账户类型");
    expect(i18nInstance.t("project_members.joining_date")).toBe("加入日期");

    // Verify switching back to en updates cleanly
    await setLanguage("en");
    expect(i18nInstance.t("role_details.admin.title")).toBe("Admin");
    expect(i18nInstance.t("role_auth.login_mediums.magic_code")).toBe("Magic code");
  });

  it("executes role-auth-i18n.helper directly across zh-CN -> en -> zh-CN for roles, login mediums, brands, sort endpoints, and invalid/prototype inputs", async () => {
    const { getLocalizedRoleLabel, getLocalizedLoginMediumLabel, getMemberSortDirectionLabel } =
      await loadRoleAuthHelper();
    const { t, receivedKeys } = createStrictTranslator();

    // 1. Simplified Chinese
    await setLanguage("zh-CN");
    expect(getLocalizedRoleLabel(20, t)).toBe("管理员");
    expect(getLocalizedRoleLabel(15, t)).toBe("成员");
    expect(getLocalizedRoleLabel(5, t)).toBe("访客");

    expect(getLocalizedLoginMediumLabel("email", t)).toBe("邮箱");
    expect(getLocalizedLoginMediumLabel("magic-code", t)).toBe("验证码");
    expect(getLocalizedLoginMediumLabel("github", t)).toBe("GitHub");
    expect(getLocalizedLoginMediumLabel("gitlab", t)).toBe("GitLab");
    expect(getLocalizedLoginMediumLabel("google", t)).toBe("Google");
    expect(getLocalizedLoginMediumLabel("gitea", t)).toBe("Gitea");

    expect(getMemberSortDirectionLabel("role", "asc", t)).toBe("访客");
    expect(getMemberSortDirectionLabel("role", "desc", t)).toBe("管理员");
    expect(getMemberSortDirectionLabel("joining_date", "asc", t)).toBe("旧");
    expect(getMemberSortDirectionLabel("joining_date", "desc", t)).toBe("新");
    expect(getMemberSortDirectionLabel("full_name", "asc", t)).toBe("A");
    expect(getMemberSortDirectionLabel("full_name", "desc", t)).toBe("Z");
    expect(getMemberSortDirectionLabel("display_name", "asc", t)).toBe("A");
    expect(getMemberSortDirectionLabel("email", "desc", t)).toBe("Z");

    // 2. Switch to English
    await setLanguage("en");
    expect(getLocalizedRoleLabel(20, t)).toBe("Admin");
    expect(getLocalizedRoleLabel(15, t)).toBe("Member");
    expect(getLocalizedRoleLabel(5, t)).toBe("Guest");

    expect(getLocalizedLoginMediumLabel("email", t)).toBe("Email");
    expect(getLocalizedLoginMediumLabel("magic-code", t)).toBe("Magic code");
    expect(getLocalizedLoginMediumLabel("github", t)).toBe("GitHub");
    expect(getLocalizedLoginMediumLabel("gitlab", t)).toBe("GitLab");
    expect(getLocalizedLoginMediumLabel("google", t)).toBe("Google");
    expect(getLocalizedLoginMediumLabel("gitea", t)).toBe("Gitea");

    expect(getMemberSortDirectionLabel("role", "asc", t)).toBe("Guest");
    expect(getMemberSortDirectionLabel("role", "desc", t)).toBe("Admin");
    expect(getMemberSortDirectionLabel("joining_date", "asc", t)).toBe("Old");
    expect(getMemberSortDirectionLabel("joining_date", "desc", t)).toBe("New");
    expect(getMemberSortDirectionLabel("full_name", "asc", t)).toBe("A");
    expect(getMemberSortDirectionLabel("full_name", "desc", t)).toBe("Z");

    // 3. Switch back to Simplified Chinese
    await setLanguage("zh-CN");
    expect(getLocalizedRoleLabel(20, t)).toBe("管理员");
    expect(getLocalizedLoginMediumLabel("magic-code", t)).toBe("验证码");
    expect(getMemberSortDirectionLabel("role", "asc", t)).toBe("访客");
    expect(getMemberSortDirectionLabel("joining_date", "desc", t)).toBe("新");

    // 4. Unknown, missing, prototype, and invalid runtime inputs must return empty string without passing non-strings to t
    const callsBeforeInvalid = receivedKeys.length;
    const invalidLoginMediums: unknown[] = [
      "future-login",
      "sso-custom",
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
    for (const medium of invalidLoginMediums) {
      const result = getLocalizedLoginMediumLabel(medium as string | null | undefined, t);
      expect(typeof result).toBe("string");
      expect(result).toBe("");
    }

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
    for (const role of invalidRoles) {
      const result = getLocalizedRoleLabel(role as number | null | undefined, t);
      expect(typeof result).toBe("string");
      expect(result).toBe("");
    }

    const invalidSortProps: unknown[] = ["constructor", "__proto__", "toString", "unknown_prop", null, undefined];
    for (const prop of invalidSortProps) {
      const ascResult = getMemberSortDirectionLabel(prop as string, "asc", t);
      const descResult = getMemberSortDirectionLabel(prop as string, "desc", t);
      expect(typeof ascResult).toBe("string");
      expect(ascResult).toBe("");
      expect(typeof descResult).toBe("string");
      expect(descResult).toBe("");
    }

    expect(receivedKeys.length).toBe(callsBeforeInvalid);
  });

  it("ensures target components no longer render raw ROLE, LOGIN_MEDIUM_LABELS, or hardcoded member labels", () => {
    const inviteFields = fs.readFileSync(
      path.join(REPO_ROOT, "apps/web/components/workspace/invite-modal/fields.tsx"),
      "utf-8"
    );
    expect(inviteFields).toContain("getLocalizedRoleLabel(roleKey, t)");
    expect(inviteFields).toContain("getLocalizedRoleLabel(value, t)");
    expect(inviteFields).toContain('aria-label={t("remove")}');
    expect(inviteFields).not.toContain("{ROLE[value]}");

    const mentionUser = fs.readFileSync(
      path.join(REPO_ROOT, "apps/web/components/editor/embeds/mentions/user.tsx"),
      "utf-8"
    );
    expect(mentionUser).toContain("getLocalizedRoleLabel(roleDetails, t)");
    expect(mentionUser).toContain('@{t("role_auth.editor.suspended_user")}');
    expect(mentionUser).not.toContain("{ROLE[roleDetails]}");
    expect(mentionUser).not.toContain("@suspended user");

    const memberColumns = fs.readFileSync(
      path.join(REPO_ROOT, "apps/web/components/workspace/settings/useMemberColumns.tsx"),
      "utf-8"
    );
    expect(memberColumns).toContain("getLocalizedLoginMediumLabel(loginMedium, t)");
    expect(memberColumns).not.toContain("LOGIN_MEDIUM_LABELS[loginMedium]");
    // Internal React column keys remain unchanged
    expect(memberColumns).toContain('key: "Authentication"');
    expect(memberColumns).toContain('key: "Account type"');

    const projectColumns = fs.readFileSync(
      path.join(REPO_ROOT, "apps/web/components/projects/settings/useProjectColumns.tsx"),
      "utf-8"
    );
    expect(projectColumns).toContain('content: t("project_members.full_name")');
    expect(projectColumns).toContain('content: t("project_members.display_name")');
    expect(projectColumns).toContain('content: t("project_members.email")');
    expect(projectColumns).toContain('content: t("workspace_settings.settings.members.details.account_type")');
    expect(projectColumns).toContain('content: t("project_members.joining_date")');
    // Internal React column keys remain unchanged
    expect(projectColumns).toContain('key: "Full Name"');
    expect(projectColumns).toContain('key: "Account Type"');

    const memberHeader = fs.readFileSync(
      path.join(REPO_ROOT, "apps/web/components/project/member-header-column.tsx"),
      "utf-8"
    );
    expect(memberHeader).toContain('getMemberSortDirectionLabel(property, "asc", t)');
    expect(memberHeader).toContain('getMemberSortDirectionLabel(property, "desc", t)');
    expect(memberHeader).not.toContain("propertyDetails.ascendingOrderTitle");
    expect(memberHeader).not.toContain("propertyDetails.descendingOrderTitle");
  });
});
