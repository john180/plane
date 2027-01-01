/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TChartData } from "@plane/types";

export type TProjectInsightsDimensionKey =
  | "common.work_items"
  | "common.cycles"
  | "common.modules"
  | "insights.project_dimensions.intake"
  | "common.members"
  | "common.pages"
  | "views";

export type TProjectInsightsTranslator = (key: TProjectInsightsDimensionKey) => string;

const PROJECT_INSIGHTS_DIMENSION_KEYS = new Map<string, TProjectInsightsDimensionKey>([
  ["work_items", "common.work_items"],
  ["cycles", "common.cycles"],
  ["modules", "common.modules"],
  ["intake", "insights.project_dimensions.intake"],
  ["members", "common.members"],
  ["pages", "common.pages"],
  ["views", "views"],
]);

/**
 * Localizes Project Insights dimension labels using only the stable API `key`
 * returned by `AdvanceAnalyticsChartEndpoint.project_chart()`.
 * Preserves original `key`, `count`, order, and falls back to raw `name` for unknown keys.
 */
export function localizeProjectInsightsData<T extends TChartData<string, string>>(
  data: readonly T[] | undefined,
  t: TProjectInsightsTranslator
): T[] {
  if (!data) return [];

  return data.map((item) => {
    const translationKey = PROJECT_INSIGHTS_DIMENSION_KEYS.get(item.key);
    if (!translationKey) {
      return { ...item };
    }
    return {
      ...item,
      name: t(translationKey),
    };
  });
}

export const getProjectInsightsRadars = (countLabel: string) => [
  {
    key: "count",
    name: countLabel,
    fill: "var(--text-color-accent-primary)",
    stroke: "var(--text-color-accent-primary)",
    fillOpacity: 0.6,
    dot: {
      r: 4,
      fillOpacity: 1,
    },
  },
];
