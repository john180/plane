/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { IProjectMemberDisplayProperties } from "@plane/constants";
import { LOGIN_MEDIUM_LABELS, MEMBER_PROPERTY_DETAILS, ROLE, ROLE_DETAILS } from "@plane/constants";
import type { TLoginMediums } from "@plane/types";
import { EUserWorkspaceRoles } from "@plane/types";

type TTranslateFn = (key: string) => string;

const LOGIN_MEDIUM_I18N_KEYS: Partial<Record<TLoginMediums, string>> = {
  email: "role_auth.login_mediums.email",
  "magic-code": "role_auth.login_mediums.magic_code",
};

/**
 * Resolves a workspace/project role numeric enum into a localized display label,
 * reusing `ROLE_DETAILS` translation keys with a safe fallback to `ROLE`.
 */
export function getLocalizedRoleLabel(role: number | null | undefined, t: TTranslateFn): string {
  if (role === null || role === undefined) return "";
  const roleDetails = ROLE_DETAILS[role as keyof typeof ROLE_DETAILS];
  if (roleDetails?.i18n_title) return t(roleDetails.i18n_title);
  return ROLE[role as keyof typeof ROLE] ?? "";
}

/**
 * Resolves a login medium enum into a localized display label while preserving
 * third-party brand names (GitHub, GitLab, Google, Gitea, etc.).
 */
export function getLocalizedLoginMediumLabel(loginMedium: TLoginMediums | null | undefined, t: TTranslateFn): string {
  if (!loginMedium) return "";
  const i18nKey = LOGIN_MEDIUM_I18N_KEYS[loginMedium];
  if (i18nKey) return t(i18nKey);
  return LOGIN_MEDIUM_LABELS[loginMedium] ?? loginMedium;
}

/**
 * Resolves localized sort-direction endpoint labels for member table header menus
 * without altering sort keys or ordering behavior.
 */
export function getMemberSortDirectionLabel(
  property: keyof IProjectMemberDisplayProperties,
  direction: "asc" | "desc",
  t: TTranslateFn
): string {
  if (property === "role") {
    return direction === "asc"
      ? getLocalizedRoleLabel(EUserWorkspaceRoles.GUEST, t)
      : getLocalizedRoleLabel(EUserWorkspaceRoles.ADMIN, t);
  }
  if (property === "joining_date") {
    return direction === "asc" ? t("role_auth.member_sort.old") : t("role_auth.member_sort.new");
  }
  const propertyDetails = MEMBER_PROPERTY_DETAILS[property];
  return direction === "asc" ? propertyDetails.ascendingOrderTitle : propertyDetails.descendingOrderTitle;
}
