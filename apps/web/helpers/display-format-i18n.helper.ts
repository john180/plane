/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TEstimateSystemKeys } from "@plane/types";
import { EEstimateSystem } from "@plane/types";

export type TDisplayFormatTranslationKey =
  | "display_format.read_time.minutes"
  | "display_format.read_time.seconds"
  | "display_format.reaction_users.multiple"
  | "display_format.reaction_users.overflow"
  | "display_format.reaction_users.separator"
  | "display_format.reaction_users.two"
  | "display_format.work_item_copy_name"
  | "management.estimates.create.duration.hours"
  | "management.estimates.create.duration.hours_minutes"
  | "management.estimates.create.duration.minutes"
  | "management.estimates.create.preview_separator";

export type TDisplayFormatTranslator = (
  key: TDisplayFormatTranslationKey,
  params?: Record<string, string | number>
) => string;

/**
 * Formats the default name for a newly duplicated work item while preserving
 * the original title verbatim (including any existing "copy", English text, or
 * special characters).
 */
export function formatWorkItemCopyName(name: string, t: TDisplayFormatTranslator): string {
  return t("display_format.work_item_copy_name", { name });
}

/**
 * Formats a list of reaction user display names for tooltips while preserving
 * original display names, order, and count semantics (0, 1, 2, 3, 4, 5+).
 */
export function formatLocalizedReactionUsers(users: readonly string[], t: TDisplayFormatTranslator): string {
  const count = users.length;
  if (count === 0) return "";
  if (count === 1) return users[0];
  if (count === 2) {
    return t("display_format.reaction_users.two", {
      first: users[0],
      second: users[1],
    });
  }

  const separator = t("display_format.reaction_users.separator");
  if (count === 3) {
    return t("display_format.reaction_users.multiple", {
      leading: users.slice(0, 2).join(separator),
      last: users[2],
    });
  }
  if (count === 4) {
    return t("display_format.reaction_users.multiple", {
      leading: users.slice(0, 3).join(separator),
      last: users[3],
    });
  }
  return t("display_format.reaction_users.overflow", {
    leading: users.slice(0, 3).join(separator),
    count: count - 3,
  });
}

/**
 * Formats document read time from rounded seconds using locale-appropriate units
 * while preserving the existing <60s -> seconds, >=60s -> ceil(seconds / 60) minutes rule.
 */
export function formatDocumentReadTime(readTimeInSeconds: number, t: TDisplayFormatTranslator): string {
  if (readTimeInSeconds < 60) {
    return t("display_format.read_time.seconds", { seconds: readTimeInSeconds });
  }
  return t("display_format.read_time.minutes", { minutes: Math.ceil(readTimeInSeconds / 60) });
}

/**
 * Formats a time estimate value (stored in minutes) for UI display using
 * locale-appropriate hour/minute units while preserving zero-value semantics.
 */
export function formatTimeEstimateValue(
  rawValue: string | number | null | undefined,
  t?: TDisplayFormatTranslator
): string {
  if (rawValue === null || rawValue === undefined || rawValue === "") return "";
  const totalMinutes = typeof rawValue === "number" ? rawValue : Number(rawValue);
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) return "";

  const hours = Math.floor(totalMinutes / 60);
  const minutes = Math.floor(totalMinutes % 60);

  if (hours > 0 && minutes > 0) {
    return t ? t("management.estimates.create.duration.hours_minutes", { hours, minutes }) : `${hours}h ${minutes}m`;
  }
  if (hours > 0) {
    return t ? t("management.estimates.create.duration.hours", { hours }) : `${hours}h`;
  }
  if (minutes > 0) {
    return t ? t("management.estimates.create.duration.minutes", { minutes }) : `${minutes}m`;
  }
  return "";
}

/**
 * Formats an estimate point value for UI display: time estimates use localized
 * hour/minute units, while non-time custom values are returned verbatim.
 */
export function formatEstimateDisplayValue(
  estimateType: TEstimateSystemKeys | undefined,
  rawValue: string,
  t?: TDisplayFormatTranslator
): string;
export function formatEstimateDisplayValue(
  estimateType: TEstimateSystemKeys | undefined,
  rawValue: string | undefined,
  t?: TDisplayFormatTranslator
): string | undefined;
export function formatEstimateDisplayValue(
  estimateType: TEstimateSystemKeys | undefined,
  rawValue: string | undefined,
  t?: TDisplayFormatTranslator
): string | undefined {
  if (estimateType === EEstimateSystem.TIME) {
    return formatTimeEstimateValue(rawValue, t);
  }
  return rawValue;
}
