/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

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
