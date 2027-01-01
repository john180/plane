/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { calculateTimeAgo, renderFormattedDate, renderFormattedTime } from "@plane/utils";

export type TCommentTranslator = (key: string, params?: Record<string, unknown>) => string;

export function getCommentActionLabel(t: TCommentTranslator): string {
  return t("work_item_activity.notification.commented");
}

export function formatCommentTimestampTooltip(
  createdAt: string | Date | undefined | null,
  t: TCommentTranslator,
  locale?: string
): string {
  const date = renderFormattedDate(createdAt, undefined, locale) ?? "";
  const time = createdAt ? renderFormattedTime(createdAt, "24-hour", locale) : "";
  return t("shared_copy.comment.timestamp_tooltip", { date, time });
}

export function formatCommentTimestampLabel(
  createdAt: string | number | Date | null,
  editedAt: string | Date | null | undefined,
  t: TCommentTranslator,
  locale?: string
): string {
  const timeAgo = calculateTimeAgo(createdAt, locale);
  if (!editedAt) return timeAgo;
  return t("shared_copy.comment.edited_time_ago", { timeAgo });
}
