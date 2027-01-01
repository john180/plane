/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TEstimatePointsObject, TEstimateSystemKeys } from "@plane/types";

export type TEstimatePreviewTranslationKey =
  | "management.estimates.create.duration.hours"
  | "management.estimates.create.duration.hours_minutes"
  | "management.estimates.create.duration.minutes"
  | "management.estimates.create.preview_separator"
  | "management.estimates.create.templates.easy_to_hard.easy"
  | "management.estimates.create.templates.easy_to_hard.medium"
  | "management.estimates.create.templates.easy_to_hard.hard"
  | "management.estimates.create.templates.easy_to_hard.very_hard";

export type TEstimatePreviewTranslator = (
  key: TEstimatePreviewTranslationKey,
  params?: Record<string, string | number>
) => string;

const EASY_TO_HARD_PREVIEW_KEYS = new Map<number, TEstimatePreviewTranslationKey>([
  [1, "management.estimates.create.templates.easy_to_hard.easy"],
  [2, "management.estimates.create.templates.easy_to_hard.medium"],
  [3, "management.estimates.create.templates.easy_to_hard.hard"],
  [4, "management.estimates.create.templates.easy_to_hard.very_hard"],
]);

function formatTimeEstimatePreviewValue(rawValue: string, t: TEstimatePreviewTranslator): string {
  const totalMinutes = Number(rawValue);
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) {
    return "";
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = Math.floor(totalMinutes % 60);

  if (hours > 0 && minutes > 0) {
    return t("management.estimates.create.duration.hours_minutes", { hours, minutes });
  }
  if (hours > 0) {
    return t("management.estimates.create.duration.hours", { hours });
  }
  if (minutes > 0) {
    return t("management.estimates.create.duration.minutes", { minutes });
  }
  return "";
}

/**
 * Formats a single built-in estimate template value for display in the template picker preview.
 * Only translates stable built-in template/option identifiers (such as `categories/easy_to_hard`
 * and `time` duration units) without mutating underlying template values or submission payloads.
 */
export function formatEstimateTemplatePreviewItem(params: {
  estimateSystem: TEstimateSystemKeys;
  templateName: string;
  item: Pick<TEstimatePointsObject, "key" | "value">;
  t: TEstimatePreviewTranslator;
}): string {
  const { estimateSystem, templateName, item, t } = params;

  if (estimateSystem === "time") {
    return formatTimeEstimatePreviewValue(item.value, t);
  }

  if (estimateSystem === "categories" && templateName === "easy_to_hard") {
    const translationKey = EASY_TO_HARD_PREVIEW_KEYS.get(item.key);
    if (translationKey) {
      return t(translationKey);
    }
  }

  return item.value;
}

/**
 * Formats all preview values for a built-in estimate template using locale-appropriate separators.
 */
export function formatEstimateTemplatePreview(params: {
  estimateSystem: TEstimateSystemKeys;
  templateName: string;
  values: ReadonlyArray<Pick<TEstimatePointsObject, "key" | "value">>;
  t: TEstimatePreviewTranslator;
}): string {
  const { estimateSystem, templateName, values, t } = params;
  return values
    .map((item) =>
      formatEstimateTemplatePreviewItem({
        estimateSystem,
        templateName,
        item,
        t,
      })
    )
    .join(t("management.estimates.create.preview_separator"));
}
