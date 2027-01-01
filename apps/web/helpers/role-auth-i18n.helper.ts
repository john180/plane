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

function hasOwn(target: object, key: PropertyKey): boolean {
  return Object.prototype.hasOwnProperty.call(target, key);
}

/**
 * Resolves a workspace/project role numeric enum into a localized display label,
 * reusing `ROLE_DETAILS` translation keys with an own-property fallback to `ROLE`.
 */
export function getLocalizedRoleLabel(role: number | null | undefined, t: TTranslateFn): string {
  if (typeof role !== "number" || !Number.isFinite(role)) return "";
  if (hasOwn(ROLE_DETAILS, role)) {
    const roleDetails = ROLE_DETAILS[role as keyof typeof ROLE_DETAILS];
    if (typeof roleDetails?.i18n_title === "string" && roleDetails.i18n_title.length > 0) {
      const translated = t(roleDetails.i18n_title);
      return typeof translated === "string" ? translated : "";
    }
  }
  if (hasOwn(ROLE, role)) {
    const fallbackLabel = ROLE[role as keyof typeof ROLE];
    return typeof fallbackLabel === "string" ? fallbackLabel : "";
  }
  return "";
}

/**
 * Resolves a login medium enum into a localized display label while preserving
 * explicit third-party brand names (GitHub, GitLab, Google, Gitea, etc.) and
 * returning an empty string for unknown, missing, or invalid inputs.
 */
export function getLocalizedLoginMediumLabel(loginMedium: TLoginMediums | null | undefined, t: TTranslateFn): string {
  if (typeof loginMedium !== "string" || loginMedium.length === 0) return "";
  if (hasOwn(LOGIN_MEDIUM_I18N_KEYS, loginMedium)) {
    const i18nKey = LOGIN_MEDIUM_I18N_KEYS[loginMedium as keyof typeof LOGIN_MEDIUM_I18N_KEYS];
    if (typeof i18nKey === "string" && i18nKey.length > 0) {
      const translated = t(i18nKey);
      return typeof translated === "string" ? translated : "";
    }
  }
  if (hasOwn(LOGIN_MEDIUM_LABELS, loginMedium)) {
    const brandLabel = LOGIN_MEDIUM_LABELS[loginMedium as keyof typeof LOGIN_MEDIUM_LABELS];
    return typeof brandLabel === "string" ? brandLabel : "";
  }
  return "";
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
    const translated = direction === "asc" ? t("role_auth.member_sort.old") : t("role_auth.member_sort.new");
    return typeof translated === "string" ? translated : "";
  }
  if (typeof property === "string" && hasOwn(MEMBER_PROPERTY_DETAILS, property)) {
    const propertyDetails = MEMBER_PROPERTY_DETAILS[property];
    const label = direction === "asc" ? propertyDetails.ascendingOrderTitle : propertyDetails.descendingOrderTitle;
    return typeof label === "string" ? label : "";
  }
  return "";
}
