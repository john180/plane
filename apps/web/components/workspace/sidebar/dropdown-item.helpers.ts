/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { EUserPermissions } from "@plane/constants";
import { getLocalizedRoleLabel } from "../../../helpers/role-auth-i18n.helper";

export type TRoleTranslator = (key: string) => string;

export function getWorkspaceSidebarRoleLabel(role: number | null | undefined, t: TRoleTranslator): string {
  return getLocalizedRoleLabel(role, t) || getLocalizedRoleLabel(EUserPermissions.GUEST, t);
}
