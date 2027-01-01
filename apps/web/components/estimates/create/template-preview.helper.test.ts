/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EEstimateSystem, ESTIMATE_SYSTEMS } from "@plane/constants";
import enManagement from "../../../../../packages/i18n/src/locales/en/management.json";
import zhCnManagement from "../../../../../packages/i18n/src/locales/zh-CN/management.json";
import {
  formatEstimateTemplatePreview,
  formatEstimateTemplatePreviewItem,
  type TEstimatePreviewTranslationKey,
  type TEstimatePreviewTranslator,
} from "./template-preview.helper";

function createTranslator(locale: "en" | "zh-CN"): TEstimatePreviewTranslator {
  const root = locale === "zh-CN" ? zhCnManagement : enManagement;
  return (key: TEstimatePreviewTranslationKey, params?: Record<string, string | number>) => {
    const raw = key.split(".").reduce<unknown>((acc, segment) => {
      if (acc && typeof acc === "object" && Object.prototype.hasOwnProperty.call(acc, segment)) {
        return (acc as Record<string, unknown>)[segment];
      }
      return undefined;
    }, root);
    if (typeof raw !== "string") {
      throw new Error(`Missing translation key: ${key}`);
    }
    if (!params) return raw;
    return raw.replace(/\{(\w+)\}/g, (_, token: string) => String(params[token] ?? ""));
  };
}

describe("formatEstimateTemplatePreview", () => {
  const tZh = createTranslator("zh-CN");
  const tEn = createTranslator("en");

  it("localizes built-in easy_to_hard template preview via stable keys without mutating underlying template values", () => {
    const values = ESTIMATE_SYSTEMS.categories.templates.easy_to_hard.values;

    assert.equal(
      formatEstimateTemplatePreview({
        estimateSystem: EEstimateSystem.CATEGORIES,
        templateName: "easy_to_hard",
        values,
        t: tZh,
      }),
      "简单、中等、困难、非常困难"
    );

    assert.equal(
      formatEstimateTemplatePreview({
        estimateSystem: EEstimateSystem.CATEGORIES,
        templateName: "easy_to_hard",
        values,
        t: tEn,
      }),
      "Easy, Medium, Hard, Very Hard"
    );

    // Underlying template values remain untouched for stage-two editing and API submission
    assert.deepEqual(
      values.map((item) => item.value),
      ["Easy", "Medium", "Hard", "Very Hard"]
    );
  });

  it("preserves T-shirt size abbreviations, numeric points, and custom editable category values", () => {
    assert.equal(
      formatEstimateTemplatePreview({
        estimateSystem: EEstimateSystem.CATEGORIES,
        templateName: "t_shirt_sizes",
        values: ESTIMATE_SYSTEMS.categories.templates.t_shirt_sizes.values,
        t: tZh,
      }),
      "XS、S、M、L、XL、XXL"
    );
    assert.equal(
      formatEstimateTemplatePreview({
        estimateSystem: EEstimateSystem.CATEGORIES,
        templateName: "t_shirt_sizes",
        values: ESTIMATE_SYSTEMS.categories.templates.t_shirt_sizes.values,
        t: tEn,
      }),
      "XS, S, M, L, XL, XXL"
    );

    assert.equal(
      formatEstimateTemplatePreview({
        estimateSystem: EEstimateSystem.POINTS,
        templateName: "fibonacci",
        values: ESTIMATE_SYSTEMS.points.templates.fibonacci.values,
        t: tZh,
      }),
      "1、2、3、5、8、13"
    );
    assert.equal(
      formatEstimateTemplatePreview({
        estimateSystem: EEstimateSystem.POINTS,
        templateName: "fibonacci",
        values: ESTIMATE_SYSTEMS.points.templates.fibonacci.values,
        t: tEn,
      }),
      "1, 2, 3, 5, 8, 13"
    );

    // Custom / unknown templates preserve user-defined or raw labels
    assert.equal(
      formatEstimateTemplatePreview({
        estimateSystem: EEstimateSystem.CATEGORIES,
        templateName: "custom",
        values: [
          { key: 1, value: "Easy" },
          { key: 2, value: "Sprint Ready" },
        ],
        t: tZh,
      }),
      "Easy、Sprint Ready"
    );
    assert.equal(
      formatEstimateTemplatePreviewItem({
        estimateSystem: EEstimateSystem.CATEGORIES,
        templateName: "easy_to_hard",
        item: { key: 99, value: "Custom Tier" },
        t: tZh,
      }),
      "Custom Tier"
    );
  });

  it("localizes time template preview durations with hours, minutes, and locale-appropriate separators", () => {
    const timeValues = [
      { key: 1, value: "30" },
      { key: 2, value: "60" },
      { key: 3, value: "90" },
      { key: 4, value: "120" },
    ];

    assert.equal(
      formatEstimateTemplatePreview({
        estimateSystem: EEstimateSystem.TIME,
        templateName: "hours",
        values: timeValues,
        t: tZh,
      }),
      "30 分钟、1 小时、1 小时 30 分钟、2 小时"
    );

    assert.equal(
      formatEstimateTemplatePreview({
        estimateSystem: EEstimateSystem.TIME,
        templateName: "hours",
        values: timeValues,
        t: tEn,
      }),
      "30m, 1h, 1h 30m, 2h"
    );

    assert.equal(
      formatEstimateTemplatePreviewItem({
        estimateSystem: EEstimateSystem.TIME,
        templateName: "hours",
        item: { key: 1, value: "0" },
        t: tZh,
      }),
      ""
    );
  });
});
