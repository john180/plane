/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TEstimatePointsObject, TEstimateSystemKeys, TEstimateTypeErrorObject } from "@plane/types";
import { isEstimatePointValuesRepeated } from "@plane/utils";

export type TStageTwoCategoryTranslationKey =
  | "management.estimates.create.templates.easy_to_hard.easy"
  | "management.estimates.create.templates.easy_to_hard.medium"
  | "management.estimates.create.templates.easy_to_hard.hard"
  | "management.estimates.create.templates.easy_to_hard.very_hard";

export type TStageTwoCategoryTranslator = (key: TStageTwoCategoryTranslationKey) => string;

export type TEstimateDraftPoint = TEstimatePointsObject & {
  /** Stable unique identity for draft items in step 2; independent of locale, value, and order. */
  draftId?: string;
  /** Stable original item key from the built-in template; undefined for user-added items. */
  sourceTemplateKey?: number;
  /** True once the user explicitly edits or adds this item; prevents auto-localization overwrites. */
  isUserEdited?: boolean;
};

export type TEstimateDraftErrorMap = Record<string, TEstimateTypeErrorObject> | undefined;

let nextDraftIdSequence = 1;

export function createEstimateDraftId(prefix = "estimate-draft"): string {
  const id = `${prefix}-${nextDraftIdSequence}`;
  nextDraftIdSequence += 1;
  return id;
}

/**
 * Returns a stable identity key for React keys, Sortable drag-and-drop matching, and error maps.
 * Never derives identity from the mutable display `value`.
 */
export function getEstimatePointIdentity(point: TEstimateDraftPoint): string {
  if (point.draftId) return point.draftId;
  if (point.id) return point.id;
  return `key-${point.key}`;
}

function normalizeStageTwoEstimateDraftKeys(drafts: ReadonlyArray<TEstimateDraftPoint>): TEstimateDraftPoint[] {
  return drafts.map((item, index) => ({
    ...item,
    key: index + 1,
  }));
}

function matchesDraftTarget(item: TEstimateDraftPoint, target: string | number): boolean {
  return typeof target === "string" ? getEstimatePointIdentity(item) === target : item.key === target;
}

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

  return templateValues.map((item, index) => ({
    id: item.id,
    key: index + 1,
    value: resolveStageTwoCategoryDefaultValue({
      estimateSystem,
      templateType,
      sourceTemplateKey: item.key,
      fallbackValue: item.value,
      t,
    }),
    draftId: createEstimateDraftId(),
    sourceTemplateKey: item.key,
    isUserEdited: false,
  }));
}

/**
 * Updates unedited system-default draft items when the active locale changes,
 * while preserving user-edited or user-added items verbatim (including English inputs)
 * and keeping every item's stable `draftId` untouched.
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
      draftId: item.draftId,
      sourceTemplateKey: item.sourceTemplateKey,
      isUserEdited: item.isUserEdited,
    };
  });
}

export function updateStageTwoEstimateDraft(
  drafts: ReadonlyArray<TEstimateDraftPoint>,
  target: string | number,
  nextValue: string
): TEstimateDraftPoint[] {
  return drafts.map((item) =>
    matchesDraftTarget(item, target) ? { ...item, value: nextValue, isUserEdited: true } : item
  );
}

export function addStageTwoEstimateDraft(
  drafts: ReadonlyArray<TEstimateDraftPoint>,
  newPoint: TEstimateDraftPoint
): TEstimateDraftPoint[] {
  return normalizeStageTwoEstimateDraftKeys([
    ...drafts,
    {
      id: newPoint.id,
      key: drafts.length + 1,
      value: newPoint.value,
      draftId: newPoint.draftId ?? createEstimateDraftId(),
      sourceTemplateKey: undefined,
      isUserEdited: true,
    },
  ]);
}

export function removeStageTwoEstimateDraft(
  drafts: ReadonlyArray<TEstimateDraftPoint>,
  target: string | number
): TEstimateDraftPoint[] {
  return normalizeStageTwoEstimateDraftKeys(drafts.filter((item) => !matchesDraftTarget(item, target)));
}

export function reorderStageTwoEstimateDrafts(
  reorderedDrafts: ReadonlyArray<TEstimateDraftPoint>
): TEstimateDraftPoint[] {
  return normalizeStageTwoEstimateDraftKeys(reorderedDrafts);
}

/**
 * Finds all draft item identities whose current display value collides with another item
 * under Plane's existing `isEstimatePointValuesRepeated` rules (e.g. after switching locale
 * causes an unedited template default to match a user-edited value).
 */
export function findDuplicateStageTwoEstimateDraftIds(
  drafts: ReadonlyArray<TEstimateDraftPoint>,
  estimateType: TEstimateSystemKeys
): Set<string> {
  const duplicateIds = new Set<string>();

  drafts.forEach((item, index) => {
    const trimmedValue = item.value.trim();
    if (!trimmedValue) return;

    const otherValues = drafts
      .filter((_, otherIndex) => otherIndex !== index)
      .map((other) => other.value)
      .filter((value) => value.trim().length > 0);

    if (isEstimatePointValuesRepeated(otherValues, estimateType, item.value)) {
      duplicateIds.add(getEstimatePointIdentity(item));
    }
  });

  return duplicateIds;
}

/**
 * Strips internal draft tracking fields before submitting to the estimate creation API,
 * preserving the exact `{ id, key, value }` contract with contiguous `1..N` keys.
 */
export function toEstimatePointsSubmissionPayload(drafts: ReadonlyArray<TEstimateDraftPoint>): TEstimatePointsObject[] {
  return drafts.map(({ id, value }, index) => ({
    id,
    key: index + 1,
    value,
  }));
}
