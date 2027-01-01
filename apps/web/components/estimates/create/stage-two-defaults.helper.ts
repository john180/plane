/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TEstimatePointsObject, TEstimateSystemKeys } from "@plane/types";
import { isEstimatePointValuesRepeated } from "@plane/utils";

export type TStageTwoCategoryTranslationKey =
  | "management.estimates.create.templates.easy_to_hard.easy"
  | "management.estimates.create.templates.easy_to_hard.medium"
  | "management.estimates.create.templates.easy_to_hard.hard"
  | "management.estimates.create.templates.easy_to_hard.very_hard";

export type TStageTwoCategoryTranslator = (key: TStageTwoCategoryTranslationKey) => string;

export type TEstimateValidationErrorReason =
  | "already_exists"
  | "character"
  | "empty"
  | "min_length"
  | "numeric"
  | "remove_empty"
  | "unable_to_process"
  | "unsaved_changes";

export type TEstimateValidationTranslationKey =
  | "project_settings.estimates.validation.already_exists"
  | "project_settings.estimates.validation.character"
  | "project_settings.estimates.validation.empty"
  | "project_settings.estimates.validation.min_length"
  | "project_settings.estimates.validation.numeric"
  | "project_settings.estimates.validation.remove_empty"
  | "project_settings.estimates.validation.unable_to_process"
  | "project_settings.estimates.validation.unsaved_changes";

export type TEstimateValidationTranslator = (key: TEstimateValidationTranslationKey) => string;

export type TEstimateDraftPoint = TEstimatePointsObject & {
  /** Stable unique identity for draft items in step 2; independent of locale, value, and order. */
  draftId?: string;
  /** Stable original item key from the built-in template; undefined for user-added items. */
  sourceTemplateKey?: number;
  /** True once the user explicitly edits or adds this item; prevents auto-localization overwrites. */
  isUserEdited?: boolean;
};

export type TEstimateDraftErrorEntry = {
  oldValue: string;
  newValue: string;
  reason: TEstimateValidationErrorReason | undefined;
};

export type TEstimateDraftErrorMap = Record<string, TEstimateDraftErrorEntry> | undefined;

const ESTIMATE_VALIDATION_REASON_KEYS = new Map<TEstimateValidationErrorReason, TEstimateValidationTranslationKey>([
  ["already_exists", "project_settings.estimates.validation.already_exists"],
  ["character", "project_settings.estimates.validation.character"],
  ["empty", "project_settings.estimates.validation.empty"],
  ["min_length", "project_settings.estimates.validation.min_length"],
  ["numeric", "project_settings.estimates.validation.numeric"],
  ["remove_empty", "project_settings.estimates.validation.remove_empty"],
  ["unable_to_process", "project_settings.estimates.validation.unable_to_process"],
  ["unsaved_changes", "project_settings.estimates.validation.unsaved_changes"],
]);

/**
 * Translates a structured validation reason at render time so error tooltips and alerts
 * always reflect the active locale without persisting stale translated strings in state.
 */
export function resolveEstimateValidationErrorMessage(
  reason: TEstimateValidationErrorReason | undefined,
  t: TEstimateValidationTranslator
): string | undefined {
  if (!reason) return undefined;
  const translationKey = ESTIMATE_VALIDATION_REASON_KEYS.get(reason);
  return translationKey ? t(translationKey) : undefined;
}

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
 * Checks whether a candidate display value duplicates any item in `drafts`
 * (optionally excluding `excludeIdentity`, e.g. the item currently being edited).
 */
export function isEstimateDraftValueRepeated(
  drafts: ReadonlyArray<TEstimateDraftPoint>,
  estimateType: TEstimateSystemKeys,
  candidateValue: string,
  excludeIdentity?: string
): boolean {
  const trimmedCandidate = candidateValue.trim();
  if (!trimmedCandidate) return false;

  const otherValues = drafts
    .filter((point) => (excludeIdentity ? getEstimatePointIdentity(point) !== excludeIdentity : true))
    .map((point) => point.value)
    .filter((value) => value.trim().length > 0);

  return Boolean(isEstimatePointValuesRepeated(otherValues, estimateType, candidateValue));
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
 * Derives the effective structured error map for the current localized `drafts`.
 * - Re-evaluates `already_exists` reasons against the current list so resolved duplicate
 *   conflicts clear immediately after a locale switch without discarding unsaved input.
 * - Merges active list-level duplicate collisions (`duplicateDraftIds`).
 */
export function resolveEffectiveEstimateDraftErrors(params: {
  rawErrors: TEstimateDraftErrorMap;
  drafts: ReadonlyArray<TEstimateDraftPoint> | undefined;
  estimateType: TEstimateSystemKeys;
  duplicateDraftIds: ReadonlySet<string>;
}): TEstimateDraftErrorMap {
  const { rawErrors, drafts, estimateType, duplicateDraftIds } = params;
  if (!rawErrors && duplicateDraftIds.size === 0) return undefined;

  const merged: Record<string, TEstimateDraftErrorEntry> = {};

  if (rawErrors) {
    Object.entries(rawErrors).forEach(([errorKey, entry]) => {
      if (!entry) return;
      const nextReason =
        entry.reason === "already_exists" && drafts
          ? isEstimateDraftValueRepeated(drafts, estimateType, entry.newValue, errorKey)
            ? "already_exists"
            : undefined
          : entry.reason;
      merged[errorKey] = {
        oldValue: entry.oldValue,
        newValue: entry.newValue,
        reason: nextReason,
      };
    });
  }

  if (drafts && duplicateDraftIds.size > 0) {
    drafts.forEach((point) => {
      const identity = getEstimatePointIdentity(point);
      if (!duplicateDraftIds.has(identity)) return;
      const existing = merged[identity];
      if (!existing?.reason) {
        merged[identity] = {
          oldValue: existing?.oldValue ?? point.value,
          newValue: existing?.newValue ?? point.value,
          reason: "already_exists",
        };
      }
    });
  }

  return Object.keys(merged).length > 0 ? merged : undefined;
}

/**
 * Returns true if any duplicate collision, active validation error, empty draft input,
 * or unsaved edit blocks creating the estimate.
 */
export function hasBlockingEstimateDraftErrors(params: {
  effectiveErrors: TEstimateDraftErrorMap;
  drafts: ReadonlyArray<TEstimateDraftPoint> | undefined;
  duplicateDraftIds: ReadonlySet<string>;
}): boolean {
  const { effectiveErrors, drafts, duplicateDraftIds } = params;
  if (duplicateDraftIds.size > 0) return true;
  if (!effectiveErrors) return false;

  const currentValueByIdentity = new Map<string, string>();
  drafts?.forEach((point) => {
    currentValueByIdentity.set(getEstimatePointIdentity(point), point.value);
  });

  return Object.entries(effectiveErrors).some(([errorKey, entry]) => {
    if (!entry) return false;
    const currentSavedValue = currentValueByIdentity.get(errorKey) ?? entry.oldValue;
    return entry.reason !== undefined || entry.newValue === "" || entry.newValue !== currentSavedValue;
  });
}

/**
 * Updates raw error entries when submission is blocked, assigning structured
 * `remove_empty` or `unsaved_changes` reasons where no active error reason is present.
 */
export function applySubmitValidationReasons(params: {
  rawErrors: TEstimateDraftErrorMap;
  effectiveErrors: TEstimateDraftErrorMap;
  drafts: ReadonlyArray<TEstimateDraftPoint> | undefined;
}): TEstimateDraftErrorMap {
  const { rawErrors, effectiveErrors, drafts } = params;
  if (!rawErrors) return rawErrors;

  const currentValueByIdentity = new Map<string, string>();
  drafts?.forEach((point) => {
    currentValueByIdentity.set(getEstimatePointIdentity(point), point.value);
  });

  const nextErrors: Record<string, TEstimateDraftErrorEntry> = {};
  Object.entries(rawErrors).forEach(([errorKey, entry]) => {
    if (!entry) return;
    const effectiveReason = effectiveErrors?.[errorKey]?.reason;
    const currentSavedValue = currentValueByIdentity.get(errorKey) ?? entry.oldValue;
    if (entry.newValue !== "" && entry.newValue === currentSavedValue && !effectiveReason) {
      return;
    }
    nextErrors[errorKey] = {
      ...entry,
      reason: effectiveReason ?? (entry.newValue === "" ? "remove_empty" : "unsaved_changes"),
    };
  });

  return nextErrors;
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
