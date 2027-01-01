/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

export type TMentionTranslator = (key: string) => string;

export function formatEditorUserMentionLabel(
  displayName: string | null | undefined,
  hasUserDetails: boolean,
  t: TMentionTranslator
): string {
  if (!hasUserDetails) {
    return `@${t("common.deactivated_user")}`;
  }
  return `@${displayName ?? ""}`;
}
