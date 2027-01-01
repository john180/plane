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
import zhCnManagement from "../../../../../packages/i18n/src/locales/zh-CN/management.json";
import {
  addStageTwoEstimateDraft,
  createStageTwoEstimateDrafts,
  removeStageTwoEstimateDraft,
  reorderStageTwoEstimateDrafts,
  syncStageTwoEstimateDraftsForLocale,
  toEstimatePointsSubmissionPayload,
  updateStageTwoEstimateDraft,
  type TStageTwoCategoryTranslationKey,
  type TStageTwoCategoryTranslator,
} from "./stage-two-defaults.helper";

function createTranslator(locale: "en" | "zh-CN"): TStageTwoCategoryTranslator {
  const root = locale === "zh-CN" ? zhCnManagement : enManagement;
  return (key: TStageTwoCategoryTranslationKey) => {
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
  };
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

    // 6. Remove key 4 ("困难")
    drafts = removeStageTwoEstimateDraft(drafts, 4);
    assert.equal(drafts.length, 4);

    // 7. Switch locale to en: unedited items update by original sourceTemplateKey (even after drag reorder!),
    // while user-edited/added items ("Easy", "Very Hard") remain untouched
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
        { key: 5, value: "Very Hard" },
      ]
    );

    // 8. Switch back to zh-CN: unedited items revert to zh-CN, user-edited English "Easy" and "Very Hard" stay English!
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
        { key: 5, value: "Very Hard" },
      ]
    );

    // 9. Submission payload strips internal metadata and preserves exact { id, key, value } shape
    const submissionPayload = toEstimatePointsSubmissionPayload(syncedBackZh);
    assert.deepEqual(submissionPayload, [
      { id: undefined, key: 1, value: "非常困难" },
      { id: undefined, key: 2, value: "Easy" },
      { id: undefined, key: 3, value: "中等" },
      { id: undefined, key: 5, value: "Very Hard" },
    ]);
    assert.equal("sourceTemplateKey" in submissionPayload[0], false);
    assert.equal("isUserEdited" in submissionPayload[0], false);
  });
});
