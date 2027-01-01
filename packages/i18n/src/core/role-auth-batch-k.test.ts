/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { NAMESPACES } from "../constants/namespaces";
import { i18nInstance, setLanguage } from "./index";

const LOCALES_DIR = path.resolve(__dirname, "../locales");
const REPO_ROOT = path.resolve(__dirname, "../../../..");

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
