/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TEstimatePointsObject, TEstimateSystemKeys } from "@plane/types";

export type TStageTwoCategoryTranslationKey =
  | "management.estimates.create.templates.easy_to_hard.easy"
  | "management.estimates.create.templates.easy_to_hard.medium"
  | "management.estimates.create.templates.easy_to_hard.hard"
  | "management.estimates.create.templates.easy_to_hard.very_hard";

export type TStageTwoCategoryTranslator = (key: TStageTwoCategoryTranslationKey) => string;

export type TEstimateDraftPoint = TEstimatePointsObject & {
  /** Stable original item key from the built-in template; undefined for user-added items. */
  sourceTemplateKey?: number;
  /** True once the user explicitly edits or adds this item; prevents auto-localization overwrites. */
  isUserEdited?: boolean;
};

const CATEGORY_TEMPLATE_DEFAULT_KEYS = new Map<string, Map<number, TStageTwoCategoryTranslationKey>>([
  [
    "easy_to_hard",
    new Map<number, TStageTwoCategoryTranslationKey>([
      [1, "management.estimates.create.templates.easy_to_hard.easy"],
      [2, "management.estimates.create.templates.easy_to_hard.medium"],
      [3, "management.estimates.create.templates.easy_to_hard.hard"],
      [4, "management.estimates.create.templates.easy_to_hard.very_hard"],
    ]),
  ],
  [
    "custom",
    new Map<number, TStageTwoCategoryTranslationKey>([
      [1, "management.estimates.create.templates.easy_to_hard.easy"],
      [2, "management.estimates.create.templates.easy_to_hard.hard"],
    ]),
  ],
]);

/**
 * Resolves the localized default label for a built-in category template item using only
 * `(estimateSystem, templateType, sourceTemplateKey)`. Never inspects English strings.
 */
export function resolveStageTwoCategoryDefaultValue(params: {
  estimateSystem: TEstimateSystemKeys;
  templateType: string | undefined;
  sourceTemplateKey: number | undefined;
  fallbackValue: string;
  t: TStageTwoCategoryTranslator;
}): string {
  const { estimateSystem, templateType, sourceTemplateKey, fallbackValue, t } = params;

  if (estimateSystem !== "categories" || !templateType || sourceTemplateKey === undefined) {
    return fallbackValue;
  }

  const templateMap = CATEGORY_TEMPLATE_DEFAULT_KEYS.get(templateType);
  const translationKey = templateMap?.get(sourceTemplateKey);
  return translationKey ? t(translationKey) : fallbackValue;
}

/**
 * Builds step-two draft items from a selected system and template without mutating
 * the underlying `ESTIMATE_SYSTEMS` template values.
 */
export function createStageTwoEstimateDrafts(params: {
  estimateSystem: TEstimateSystemKeys;
  templateType: string;
  templateValues: ReadonlyArray<TEstimatePointsObject>;
  t: TStageTwoCategoryTranslator;
}): TEstimateDraftPoint[] {
  const { estimateSystem, templateType, templateValues, t } = params;

  return templateValues.map((item) => ({
    id: item.id,
    key: item.key,
    value: resolveStageTwoCategoryDefaultValue({
      estimateSystem,
      templateType,
      sourceTemplateKey: item.key,
      fallbackValue: item.value,
      t,
    }),
    sourceTemplateKey: item.key,
    isUserEdited: false,
  }));
}

/**
 * Updates unedited system-default draft items when the active locale changes,
 * while preserving user-edited or user-added items verbatim (including English inputs).
 */
export function syncStageTwoEstimateDraftsForLocale(params: {
  drafts: ReadonlyArray<TEstimateDraftPoint>;
  estimateSystem: TEstimateSystemKeys;
  templateType: string | undefined;
  t: TStageTwoCategoryTranslator;
}): TEstimateDraftPoint[] {
  const { drafts, estimateSystem, templateType, t } = params;

  return drafts.map((item) => {
    const nextValue =
      item.isUserEdited || item.sourceTemplateKey === undefined
        ? item.value
        : resolveStageTwoCategoryDefaultValue({
            estimateSystem,
            templateType,
            sourceTemplateKey: item.sourceTemplateKey,
            fallbackValue: item.value,
            t,
          });
    return {
      id: item.id,
      key: item.key,
      value: nextValue,
      sourceTemplateKey: item.sourceTemplateKey,
      isUserEdited: item.isUserEdited,
    };
  });
}

export function updateStageTwoEstimateDraft(
  drafts: ReadonlyArray<TEstimateDraftPoint>,
  key: number,
  nextValue: string
): TEstimateDraftPoint[] {
  return drafts.map((item) => (item.key === key ? { ...item, value: nextValue, isUserEdited: true } : item));
}

export function addStageTwoEstimateDraft(
  drafts: ReadonlyArray<TEstimateDraftPoint>,
  newPoint: TEstimatePointsObject
): TEstimateDraftPoint[] {
  return [
    ...drafts,
    {
      id: newPoint.id,
      key: newPoint.key,
      value: newPoint.value,
      sourceTemplateKey: undefined,
      isUserEdited: true,
    },
  ];
}

export function removeStageTwoEstimateDraft(
  drafts: ReadonlyArray<TEstimateDraftPoint>,
  key: number
): TEstimateDraftPoint[] {
  return drafts.filter((item) => item.key !== key);
}

export function reorderStageTwoEstimateDrafts(
  reorderedDrafts: ReadonlyArray<TEstimateDraftPoint>
): TEstimateDraftPoint[] {
  return reorderedDrafts.map((item, index) => ({
    ...item,
    key: index + 1,
  }));
}

/**
 * Strips internal draft tracking fields before submitting to the estimate creation API,
 * preserving the exact `{ id, key, value }` contract.
 */
export function toEstimatePointsSubmissionPayload(drafts: ReadonlyArray<TEstimateDraftPoint>): TEstimatePointsObject[] {
  return drafts.map(({ id, key, value }) => ({
    id,
    key,
    value,
  }));
}
