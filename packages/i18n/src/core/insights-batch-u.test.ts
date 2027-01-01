/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { describe, expect, it } from "vitest";
import { NAMESPACES } from "../constants/namespaces";
import enInsights from "../locales/en/insights.json";
import zhCnInsights from "../locales/zh-CN/insights.json";

describe("Batch U insights namespace parity", () => {
  it("registers the insights namespace in NAMESPACES", () => {
    expect(NAMESPACES).toContain("insights");
  });

  it("preserves the Intake brand name in both en and zh-CN with identical keys", () => {
    expect(Object.keys(zhCnInsights)).toEqual(Object.keys(enInsights));
    expect(enInsights.insights.project_dimensions.intake).toBe("Intake");
    expect(zhCnInsights.insights.project_dimensions.intake).toBe("Intake");
  });
});
