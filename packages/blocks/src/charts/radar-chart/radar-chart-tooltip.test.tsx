/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import enReporting from "../../../../i18n/src/locales/en/reporting.json";
import zhReporting from "../../../../i18n/src/locales/zh-CN/reporting.json";
import { CustomTooltip } from "../components/tooltip";

vi.mock("@makeplane/propel/elements/tooltip", () => ({
  TooltipPopup: ({ children }: { children: React.ReactNode }) => <div data-testid="tooltip-popup">{children}</div>,
}));

describe("RadarChart CustomTooltip localization for project insights count", () => {
  it("switches tooltip series label between en and zh-CN while preserving project name and dataKey", () => {
    const payload = [{ dataKey: "count", value: 12, name: enReporting.reporting.analytics.count }];

    const { rerender } = render(
      <CustomTooltip
        active
        activeKey={null}
        label="Mobile App"
        payload={payload}
        itemKeys={["count"]}
        itemLabels={{ count: enReporting.reporting.analytics.count }}
        itemDotColors={{ count: "#3f76ff" }}
      />
    );

    expect(screen.getByText("Mobile App")).toBeTruthy();
    expect(screen.getByText("Count:")).toBeTruthy();
    expect(screen.getByText("12")).toBeTruthy();

    rerender(
      <CustomTooltip
        active
        activeKey={null}
        label="Mobile App"
        payload={[{ dataKey: "count", value: 12, name: zhReporting.reporting.analytics.count }]}
        itemKeys={["count"]}
        itemLabels={{ count: zhReporting.reporting.analytics.count }}
        itemDotColors={{ count: "#3f76ff" }}
      />
    );

    expect(screen.getByText("Mobile App")).toBeTruthy();
    expect(screen.getByText("数量:")).toBeTruthy();
    expect(screen.queryByText("Count:")).toBeNull();
    expect(screen.getByText("12")).toBeTruthy();

    // Switching back to en updates dynamically
    rerender(
      <CustomTooltip
        active
        activeKey={null}
        label="Mobile App"
        payload={payload}
        itemKeys={["count"]}
        itemLabels={{ count: enReporting.reporting.analytics.count }}
        itemDotColors={{ count: "#3f76ff" }}
      />
    );

    expect(screen.getByText("Count:")).toBeTruthy();
    expect(screen.queryByText("数量:")).toBeNull();
  });
});
