/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EEstimateSystem, ESTIMATE_SYSTEMS } from "@plane/constants";
import { isEstimatePointValuesRepeated } from "@plane/utils";
import enManagement from "../../../../../packages/i18n/src/locales/en/management.json";
import enProjectSettings from "../../../../../packages/i18n/src/locales/en/project-settings.json";
import zhCnManagement from "../../../../../packages/i18n/src/locales/zh-CN/management.json";
import zhCnProjectSettings from "../../../../../packages/i18n/src/locales/zh-CN/project-settings.json";
import {
  addStageTwoEstimateDraft,
  applySubmitValidationReasons,
  createStageTwoEstimateDrafts,
  findDuplicateStageTwoEstimateDraftIds,
  getEstimatePointIdentity,
  hasBlockingEstimateDraftErrors,
  removeStageTwoEstimateDraft,
  reorderStageTwoEstimateDrafts,
  resolveEffectiveEstimateDraftErrors,
  resolveEstimateValidationErrorMessage,
  syncStageTwoEstimateDraftsForLocale,
  toEstimatePointsSubmissionPayload,
  updateStageTwoEstimateDraft,
  type TEstimateDraftErrorMap,
  type TEstimateValidationErrorReason,
  type TEstimateValidationTranslationKey,
  type TEstimateValidationTranslator,
  type TStageTwoCategoryTranslationKey,
  type TStageTwoCategoryTranslator,
} from "./stage-two-defaults.helper";

function lookupKey(root: Record<string, unknown>, key: string): string {
  const raw = key.split(".").reduce<unknown>((acc, segment) => {
    if (acc && typeof acc === "object" && Object.prototype.hasOwnProperty.call(acc, segment)) {
      return (acc as Record<string, unknown>)[segment];
    }
    return undefined;
  }, root);
  if (typeof raw !== "string") {
    throw new Error(`Missing translation key: ${key}`);
  }
  return raw;
}

function createTranslator(locale: "en" | "zh-CN"): TStageTwoCategoryTranslator {
  const root = locale === "zh-CN" ? zhCnManagement : enManagement;
  return (key: TStageTwoCategoryTranslationKey) => lookupKey(root, key);
}

function createValidationTranslator(locale: "en" | "zh-CN"): TEstimateValidationTranslator {
  const root = locale === "zh-CN" ? zhCnProjectSettings : enProjectSettings;
  return (key: TEstimateValidationTranslationKey) => lookupKey(root, key);
}

describe("Batch U runtime regression: category estimate step-two defaults", () => {
  const tZh = createTranslator("zh-CN");
  const tEn = createTranslator("en");

  it("localizes categories/custom and categories/easy_to_hard defaults without mutating ESTIMATE_SYSTEMS", () => {
    const customTemplate = ESTIMATE_SYSTEMS.categories.templates.custom.values;
    const easyToHardTemplate = ESTIMATE_SYSTEMS.categories.templates.easy_to_hard.values;

    const zhCustom = createStageTwoEstimateDrafts({
      estimateSystem: EEstimateSystem.CATEGORIES,
      templateType: "custom",
      templateValues: customTemplate,
      t: tZh,
    });
    assert.deepEqual(
      zhCustom.map((item) => ({ key: item.key, value: item.value })),
      [
        { key: 1, value: "简单" },
        { key: 2, value: "困难" },
      ]
    );

    const zhEasyToHard = createStageTwoEstimateDrafts({
      estimateSystem: EEstimateSystem.CATEGORIES,
      templateType: "easy_to_hard",
      templateValues: easyToHardTemplate,
      t: tZh,
    });
    assert.deepEqual(
      zhEasyToHard.map((item) => ({ key: item.key, value: item.value })),
      [
        { key: 1, value: "简单" },
        { key: 2, value: "中等" },
        { key: 3, value: "困难" },
        { key: 4, value: "非常困难" },
      ]
    );

    const enEasyToHard = createStageTwoEstimateDrafts({
      estimateSystem: EEstimateSystem.CATEGORIES,
      templateType: "easy_to_hard",
      templateValues: easyToHardTemplate,
      t: tEn,
    });
    assert.deepEqual(
      enEasyToHard.map((item) => item.value),
      ["Easy", "Medium", "Hard", "Very Hard"]
    );

    // Underlying template constants remain untouched
    assert.deepEqual(
      customTemplate.map((item) => item.value),
      ["Easy", "Hard"]
    );
    assert.deepEqual(
      easyToHardTemplate.map((item) => item.value),
      ["Easy", "Medium", "Hard", "Very Hard"]
    );
  });

  it("keeps T-shirt sizes and numeric points templates unchanged", () => {
    const zhTShirt = createStageTwoEstimateDrafts({
      estimateSystem: EEstimateSystem.CATEGORIES,
      templateType: "t_shirt_sizes",
      templateValues: ESTIMATE_SYSTEMS.categories.templates.t_shirt_sizes.values,
      t: tZh,
    });
    assert.deepEqual(
      zhTShirt.map((item) => item.value),
      ["XS", "S", "M", "L", "XL", "XXL"]
    );

    const zhFibonacci = createStageTwoEstimateDrafts({
      estimateSystem: EEstimateSystem.POINTS,
      templateType: "fibonacci",
      templateValues: ESTIMATE_SYSTEMS.points.templates.fibonacci.values,
      t: tZh,
    });
    assert.deepEqual(
      zhFibonacci.map((item) => item.value),
      ["1", "2", "3", "5", "8", "13"]
    );
  });

  it("updates unedited defaults on locale switch while preserving user edits (including English 'Easy'/'Very Hard'), drag reorder, add/remove, duplicate validation, and clean payload", () => {
    // 1. Start in zh-CN with easy_to_hard
    let drafts = createStageTwoEstimateDrafts({
      estimateSystem: EEstimateSystem.CATEGORIES,
      templateType: "easy_to_hard",
      templateValues: ESTIMATE_SYSTEMS.categories.templates.easy_to_hard.values,
      t: tZh,
    });

    // 2. User edits key 1 ("简单") to literal English "Easy"
    drafts = updateStageTwoEstimateDraft(drafts, 1, "Easy");
    assert.equal(drafts[0].value, "Easy");
    assert.equal(drafts[0].isUserEdited, true);

    // 3. User adds a new item with literal English "Very Hard"
    drafts = addStageTwoEstimateDraft(drafts, { id: undefined, key: 5, value: "Very Hard" });
    assert.equal(drafts[4].value, "Very Hard");
    assert.equal(drafts[4].isUserEdited, true);

    // 4. Duplicate check via production helper: "中等" is duplicate, "Easy" is duplicate, "P0" is valid
    const currentValues = drafts.map((d) => d.value);
    assert.equal(isEstimatePointValuesRepeated(currentValues, EEstimateSystem.CATEGORIES, "中等"), true);
    assert.equal(isEstimatePointValuesRepeated(currentValues, EEstimateSystem.CATEGORIES, "Easy"), true);
    assert.equal(isEstimatePointValuesRepeated(currentValues, EEstimateSystem.CATEGORIES, "Very Hard"), true);
    assert.equal(isEstimatePointValuesRepeated(currentValues, EEstimateSystem.CATEGORIES, "P0"), false);

    // 5. Drag reorder: move key 4 ("非常困难", unedited, sourceTemplateKey=4) to the front
    drafts = reorderStageTwoEstimateDrafts([drafts[3], drafts[0], drafts[1], drafts[2], drafts[4]]);
    assert.deepEqual(
      drafts.map((d) => ({ key: d.key, value: d.value })),
      [
        { key: 1, value: "非常困难" },
        { key: 2, value: "Easy" },
        { key: 3, value: "中等" },
        { key: 4, value: "困难" },
        { key: 5, value: "Very Hard" },
      ]
    );

    // 6. Remove key 4 ("困难") -> remaining keys are normalized contiguously without holes
    drafts = removeStageTwoEstimateDraft(drafts, getEstimatePointIdentity(drafts[3]));
    assert.equal(drafts.length, 4);
    assert.deepEqual(
      drafts.map((d) => d.key),
      [1, 2, 3, 4]
    );

    // 7. Switch locale to en: unedited items update by original sourceTemplateKey (even after drag reorder!),
    // while user-edited/added items ("Easy", "Very Hard") remain untouched and collisions are flagged
    const syncedEn = syncStageTwoEstimateDraftsForLocale({
      drafts,
      estimateSystem: EEstimateSystem.CATEGORIES,
      templateType: "easy_to_hard",
      t: tEn,
    });
    assert.deepEqual(
      syncedEn.map((d) => ({ key: d.key, value: d.value })),
      [
        { key: 1, value: "Very Hard" },
        { key: 2, value: "Easy" },
        { key: 3, value: "Medium" },
        { key: 4, value: "Very Hard" },
      ]
    );
    const enCollisionIds = findDuplicateStageTwoEstimateDraftIds(syncedEn, EEstimateSystem.CATEGORIES);
    assert.deepEqual(
      [...enCollisionIds],
      [getEstimatePointIdentity(syncedEn[0]), getEstimatePointIdentity(syncedEn[3])]
    );

    // 8. Switch back to zh-CN: unedited items revert to zh-CN, user-edited English "Easy" and "Very Hard" stay English,
    // and the duplicate collision clears automatically
    const syncedBackZh = syncStageTwoEstimateDraftsForLocale({
      drafts: syncedEn,
      estimateSystem: EEstimateSystem.CATEGORIES,
      templateType: "easy_to_hard",
      t: tZh,
    });
    assert.deepEqual(
      syncedBackZh.map((d) => ({ key: d.key, value: d.value })),
      [
        { key: 1, value: "非常困难" },
        { key: 2, value: "Easy" },
        { key: 3, value: "中等" },
        { key: 4, value: "Very Hard" },
      ]
    );
    assert.equal(findDuplicateStageTwoEstimateDraftIds(syncedBackZh, EEstimateSystem.CATEGORIES).size, 0);

    // 9. Submission payload strips internal metadata and preserves exact { id, key, value } shape with contiguous keys
    const submissionPayload = toEstimatePointsSubmissionPayload(syncedBackZh);
    assert.deepEqual(submissionPayload, [
      { id: undefined, key: 1, value: "非常困难" },
      { id: undefined, key: 2, value: "Easy" },
      { id: undefined, key: 3, value: "中等" },
      { id: undefined, key: 4, value: "Very Hard" },
    ]);
    assert.equal("draftId" in submissionPayload[0], false);
    assert.equal("sourceTemplateKey" in submissionPayload[0], false);
    assert.equal("isUserEdited" in submissionPayload[0], false);
  });

  it("prevents key holes/duplicates and cross-item corruption when deleting item 2, adding a new item, and editing the last item", () => {
    let drafts = createStageTwoEstimateDrafts({
      estimateSystem: EEstimateSystem.CATEGORIES,
      templateType: "easy_to_hard",
      templateValues: ESTIMATE_SYSTEMS.categories.templates.easy_to_hard.values,
      t: tZh,
    });

    const originalIds = drafts.map(getEstimatePointIdentity);
    assert.equal(new Set(originalIds).size, 4);

    // Delete item 2 ("中等")
    drafts = removeStageTwoEstimateDraft(drafts, originalIds[1]);
    assert.deepEqual(
      drafts.map((d) => ({ key: d.key, value: d.value })),
      [
        { key: 1, value: "简单" },
        { key: 2, value: "困难" },
        { key: 3, value: "非常困难" },
      ]
    );

    // Add a new item using length + 1 (same as create-root.tsx)
    drafts = addStageTwoEstimateDraft(drafts, { id: undefined, key: drafts.length + 1, value: "史诗" });
    assert.deepEqual(
      drafts.map((d) => ({ key: d.key, value: d.value })),
      [
        { key: 1, value: "简单" },
        { key: 2, value: "困难" },
        { key: 3, value: "非常困难" },
        { key: 4, value: "史诗" },
      ]
    );

    const addedIdentity = getEstimatePointIdentity(drafts[3]);
    assert.notEqual(addedIdentity, originalIds[3]);

    // Update the newly added last item -> must ONLY update the last item, leaving "非常困难" intact
    drafts = updateStageTwoEstimateDraft(drafts, addedIdentity, "超大");
    assert.deepEqual(
      drafts.map((d) => ({ key: d.key, value: d.value })),
      [
        { key: 1, value: "简单" },
        { key: 2, value: "困难" },
        { key: 3, value: "非常困难" },
        { key: 4, value: "超大" },
      ]
    );

    // Switching locale still updates remaining unedited defaults while keeping user-added "超大"
    const syncedEn = syncStageTwoEstimateDraftsForLocale({
      drafts,
      estimateSystem: EEstimateSystem.CATEGORIES,
      templateType: "easy_to_hard",
      t: tEn,
    });
    assert.deepEqual(
      syncedEn.map((d) => ({ key: d.key, value: d.value })),
      [
        { key: 1, value: "Easy" },
        { key: 2, value: "Hard" },
        { key: 3, value: "Very Hard" },
        { key: 4, value: "超大" },
      ]
    );
    // Stable draftId identities are preserved across locale switches
    assert.deepEqual(syncedEn.map(getEstimatePointIdentity), drafts.map(getEstimatePointIdentity));

    const payload = toEstimatePointsSubmissionPayload(syncedEn);
    assert.deepEqual(payload, [
      { id: undefined, key: 1, value: "Easy" },
      { id: undefined, key: 2, value: "Hard" },
      { id: undefined, key: 3, value: "Very Hard" },
      { id: undefined, key: 4, value: "超大" },
    ]);
    for (const item of payload) {
      assert.deepEqual(new Set(Object.keys(item)), new Set(["id", "key", "value"]));
    }
  });

  it("flags duplicate collision without overwriting user input when locale switch matches a user-typed value, and keeps distinct drag identities", () => {
    let drafts = createStageTwoEstimateDrafts({
      estimateSystem: EEstimateSystem.CATEGORIES,
      templateType: "easy_to_hard",
      templateValues: ESTIMATE_SYSTEMS.categories.templates.easy_to_hard.values,
      t: tZh,
    });

    const item1Id = getEstimatePointIdentity(drafts[0]);
    const item2Id = getEstimatePointIdentity(drafts[1]);

    // User edits item 2 ("中等") to literal English "Easy" while in zh-CN
    drafts = updateStageTwoEstimateDraft(drafts, item2Id, "Easy");
    assert.equal(findDuplicateStageTwoEstimateDraftIds(drafts, EEstimateSystem.CATEGORIES).size, 0);

    // Switch locale from zh-CN to en -> item 1 translates to "Easy", colliding with user's "Easy" on item 2
    const syncedEn = syncStageTwoEstimateDraftsForLocale({
      drafts,
      estimateSystem: EEstimateSystem.CATEGORIES,
      templateType: "easy_to_hard",
      t: tEn,
    });
    assert.deepEqual(
      syncedEn.map((d) => d.value),
      ["Easy", "Easy", "Hard", "Very Hard"]
    );
    // User input is preserved (not silently overwritten) and both colliding items are flagged
    assert.equal(syncedEn[1].isUserEdited, true);
    assert.equal(syncedEn[1].value, "Easy");
    const duplicateIds = findDuplicateStageTwoEstimateDraftIds(syncedEn, EEstimateSystem.CATEGORIES);
    assert.equal(duplicateIds.has(item1Id), true);
    assert.equal(duplicateIds.has(item2Id), true);
    assert.equal(duplicateIds.size, 2);

    // Even while colliding, both "Easy" items retain distinct stable identities for Sortable drag-and-drop
    assert.notEqual(getEstimatePointIdentity(syncedEn[0]), getEstimatePointIdentity(syncedEn[1]));

    // Dragging the second "Easy" (user-edited) to the end moves the exact item and preserves its metadata
    const reordered = reorderStageTwoEstimateDrafts([syncedEn[0], syncedEn[2], syncedEn[3], syncedEn[1]]);
    assert.equal(getEstimatePointIdentity(reordered[3]), item2Id);
    assert.equal(reordered[3].isUserEdited, true);
    assert.equal(reordered[0].isUserEdited, false);

    // Switching back to zh-CN resolves the collision cleanly: item 1 returns to "简单", item 2 stays "Easy"
    const syncedBackZh = syncStageTwoEstimateDraftsForLocale({
      drafts: reordered,
      estimateSystem: EEstimateSystem.CATEGORIES,
      templateType: "easy_to_hard",
      t: tZh,
    });
    assert.deepEqual(
      syncedBackZh.map((d) => ({ key: d.key, value: d.value })),
      [
        { key: 1, value: "简单" },
        { key: 2, value: "困难" },
        { key: 3, value: "非常困难" },
        { key: 4, value: "Easy" },
      ]
    );
    assert.equal(findDuplicateStageTwoEstimateDraftIds(syncedBackZh, EEstimateSystem.CATEGORIES).size, 0);
  });

  it("re-evaluates duplicate edit/add errors across en -> zh-CN -> en without stale English messages or lost unsaved state", () => {
    const tValEn = createValidationTranslator("en");
    const tValZh = createValidationTranslator("zh-CN");

    // 1. Start in en with easy_to_hard: ["Easy", "Medium", "Hard", "Very Hard"]
    const enDrafts = createStageTwoEstimateDrafts({
      estimateSystem: EEstimateSystem.CATEGORIES,
      templateType: "easy_to_hard",
      templateValues: ESTIMATE_SYSTEMS.categories.templates.easy_to_hard.values,
      t: tEn,
    });
    const mediumId = getEstimatePointIdentity(enDrafts[1]);
    const addDraftId = "estimate-create-test-1";

    // User edits Medium -> "Hard" (collides with item 3 "Hard") AND adds new item "Easy" (collides with item 1 "Easy")
    let rawErrors: TEstimateDraftErrorMap = {
      [mediumId]: { oldValue: "Medium", newValue: "Hard", reason: "already_exists" },
      [addDraftId]: { oldValue: "", newValue: "Easy", reason: "already_exists" },
    };

    const effectiveEn1 = resolveEffectiveEstimateDraftErrors({
      rawErrors,
      drafts: enDrafts,
      estimateType: EEstimateSystem.CATEGORIES,
      duplicateDraftIds: findDuplicateStageTwoEstimateDraftIds(enDrafts, EEstimateSystem.CATEGORIES),
    });
    assert.equal(
      resolveEstimateValidationErrorMessage(effectiveEn1?.[mediumId]?.reason, tValEn),
      "Estimate value already exists."
    );
    assert.equal(
      resolveEstimateValidationErrorMessage(effectiveEn1?.[addDraftId]?.reason, tValEn),
      "Estimate value already exists."
    );
    assert.equal(
      hasBlockingEstimateDraftErrors({
        effectiveErrors: effectiveEn1,
        drafts: enDrafts,
        duplicateDraftIds: new Set(),
      }),
      true
    );

    // 2. Switch locale en -> zh-CN while edit & add forms remain open
    const zhDrafts = syncStageTwoEstimateDraftsForLocale({
      drafts: enDrafts,
      estimateSystem: EEstimateSystem.CATEGORIES,
      templateType: "easy_to_hard",
      t: tZh,
    });
    assert.deepEqual(
      zhDrafts.map((d) => d.value),
      ["简单", "中等", "困难", "非常困难"]
    );

    // Neither "Hard" nor "Easy" duplicates the Chinese list -> already_exists clears, while unsaved inputs remain tracked
    const effectiveZh = resolveEffectiveEstimateDraftErrors({
      rawErrors,
      drafts: zhDrafts,
      estimateType: EEstimateSystem.CATEGORIES,
      duplicateDraftIds: findDuplicateStageTwoEstimateDraftIds(zhDrafts, EEstimateSystem.CATEGORIES),
    });
    assert.equal(effectiveZh?.[mediumId]?.reason, undefined);
    assert.equal(effectiveZh?.[mediumId]?.newValue, "Hard");
    assert.equal(effectiveZh?.[addDraftId]?.reason, undefined);
    assert.equal(effectiveZh?.[addDraftId]?.newValue, "Easy");
    assert.equal(resolveEstimateValidationErrorMessage(effectiveZh?.[mediumId]?.reason, tValZh), undefined);
    assert.equal(resolveEstimateValidationErrorMessage(effectiveZh?.[addDraftId]?.reason, tValZh), undefined);

    // Submission is STILL blocked because both inputs are unsaved
    assert.equal(
      hasBlockingEstimateDraftErrors({
        effectiveErrors: effectiveZh,
        drafts: zhDrafts,
        duplicateDraftIds: new Set(),
      }),
      true
    );

    // 3. Switch back zh-CN -> en before clicking Create: duplicate conflicts automatically re-appear in English
    const enDraftsAgain = syncStageTwoEstimateDraftsForLocale({
      drafts: zhDrafts,
      estimateSystem: EEstimateSystem.CATEGORIES,
      templateType: "easy_to_hard",
      t: tEn,
    });
    const effectiveEn2 = resolveEffectiveEstimateDraftErrors({
      rawErrors,
      drafts: enDraftsAgain,
      estimateType: EEstimateSystem.CATEGORIES,
      duplicateDraftIds: findDuplicateStageTwoEstimateDraftIds(enDraftsAgain, EEstimateSystem.CATEGORIES),
    });
    assert.equal(
      resolveEstimateValidationErrorMessage(effectiveEn2?.[mediumId]?.reason, tValEn),
      "Estimate value already exists."
    );
    assert.equal(
      resolveEstimateValidationErrorMessage(effectiveEn2?.[addDraftId]?.reason, tValEn),
      "Estimate value already exists."
    );

    // 4. Clicking Create in zh-CN (when duplicate conflict is resolved) writes structured `unsaved_changes`,
    // which translates live across zh-CN -> en without reverting to stale `already_exists`
    rawErrors = applySubmitValidationReasons({
      rawErrors,
      effectiveErrors: effectiveZh,
      drafts: zhDrafts,
    });
    assert.equal(rawErrors?.[mediumId]?.reason, "unsaved_changes");
    assert.equal(rawErrors?.[addDraftId]?.reason, "unsaved_changes");
    assert.equal(
      resolveEstimateValidationErrorMessage(rawErrors?.[mediumId]?.reason, tValZh),
      "您有未保存的更改，请在点击完成前保存。"
    );
    assert.equal(
      resolveEstimateValidationErrorMessage(rawErrors?.[mediumId]?.reason, tValEn),
      "You have some unsaved changes, Please save them before clicking on done"
    );
  });

  it("translates persistent duplicate, empty, unsaved, and type validation reasons live across en -> zh-CN -> en", () => {
    const tValEn = createValidationTranslator("en");
    const tValZh = createValidationTranslator("zh-CN");

    // T-shirt sizes keep the same values in en and zh-CN, so editing "S" -> "M" stays duplicate across locales
    const tshirtDrafts = createStageTwoEstimateDrafts({
      estimateSystem: EEstimateSystem.CATEGORIES,
      templateType: "t_shirt_sizes",
      templateValues: ESTIMATE_SYSTEMS.categories.templates.t_shirt_sizes.values,
      t: tEn,
    });
    const sId = getEstimatePointIdentity(tshirtDrafts[1]);
    const emptyAddId = "estimate-create-empty";
    const unsavedAddId = "estimate-create-unsaved";

    let rawErrors: TEstimateDraftErrorMap = {
      [sId]: { oldValue: "S", newValue: "M", reason: "already_exists" },
      [emptyAddId]: { oldValue: "", newValue: "", reason: undefined },
      [unsavedAddId]: { oldValue: "", newValue: "XXXL", reason: undefined },
    };

    const effectiveEn = resolveEffectiveEstimateDraftErrors({
      rawErrors,
      drafts: tshirtDrafts,
      estimateType: EEstimateSystem.CATEGORIES,
      duplicateDraftIds: new Set(),
    });
    assert.equal(
      hasBlockingEstimateDraftErrors({
        effectiveErrors: effectiveEn,
        drafts: tshirtDrafts,
        duplicateDraftIds: new Set(),
      }),
      true
    );

    // Attempt submit in en -> assigns remove_empty & unsaved_changes while keeping persistent already_exists
    rawErrors = applySubmitValidationReasons({
      rawErrors,
      effectiveErrors: effectiveEn,
      drafts: tshirtDrafts,
    });
    assert.equal(rawErrors?.[sId]?.reason, "already_exists");
    assert.equal(rawErrors?.[emptyAddId]?.reason, "remove_empty");
    assert.equal(rawErrors?.[unsavedAddId]?.reason, "unsaved_changes");

    // Verify en -> zh-CN -> en live translation for all structured validation reasons
    const reasonsToCheck: TEstimateValidationErrorReason[] = [
      "already_exists",
      "remove_empty",
      "unsaved_changes",
      "empty",
      "character",
      "numeric",
      "min_length",
      "unable_to_process",
    ];
    for (const reason of reasonsToCheck) {
      const enText = resolveEstimateValidationErrorMessage(reason, tValEn);
      const zhText = resolveEstimateValidationErrorMessage(reason, tValZh);
      assert.ok(enText && enText.length > 0, `Expected non-empty en message for ${reason}`);
      assert.ok(zhText && zhText.length > 0, `Expected non-empty zh-CN message for ${reason}`);
      assert.notEqual(enText, zhText, `Expected distinct localized messages for ${reason}`);
      assert.equal(resolveEstimateValidationErrorMessage(reason, tValEn), enText);
    }
  });
});
