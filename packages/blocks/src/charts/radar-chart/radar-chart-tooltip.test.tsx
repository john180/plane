/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import React from "react";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { initPromise, setLanguage, TranslationProvider } from "@plane/i18n";
import enReporting from "../../../../i18n/src/locales/en/reporting.json";
import zhReporting from "../../../../i18n/src/locales/zh-CN/reporting.json";
import { CustomTooltip } from "../components/tooltip";

vi.mock("@makeplane/propel/elements/tooltip", () => ({
  TooltipPopup: ({ children }: { children: React.ReactNode }) => <div data-testid="tooltip-popup">{children}</div>,
}));

describe("RadarChart CustomTooltip localization for project insights count", () => {
  beforeAll(async () => {
    await initPromise;
  });

  afterEach(async () => {
    await act(async () => {
      await setLanguage("en");
    });
  });

  it("switches tooltip series label and colon between en and zh-CN while preserving project name and dataKey", async () => {
    await act(async () => {
      await setLanguage("en");
    });
    const payload = [{ dataKey: "count", value: 12, name: enReporting.reporting.analytics.count }];

    const { rerender } = render(
      <TranslationProvider>
        <CustomTooltip
          active
          activeKey={null}
          label="Mobile App"
          payload={payload}
          itemKeys={["count"]}
          itemLabels={{ count: enReporting.reporting.analytics.count }}
          itemDotColors={{ count: "#3f76ff" }}
        />
      </TranslationProvider>
    );

    expect(screen.getByText("Mobile App")).toBeTruthy();
    expect(screen.getByText("Count:")).toBeTruthy();
    expect(screen.getByText("12")).toBeTruthy();

    await act(async () => {
      await setLanguage("zh-CN");
    });
    rerender(
      <TranslationProvider>
        <CustomTooltip
          active
          activeKey={null}
          label="Mobile App"
          payload={[{ dataKey: "count", value: 12, name: zhReporting.reporting.analytics.count }]}
          itemKeys={["count"]}
          itemLabels={{ count: zhReporting.reporting.analytics.count }}
          itemDotColors={{ count: "#3f76ff" }}
        />
      </TranslationProvider>
    );

    expect(screen.getByText("Mobile App")).toBeTruthy();
    expect(screen.getByText("数量：")).toBeTruthy();
    expect(screen.queryByText("Count:")).toBeNull();
    expect(screen.queryByText("数量:")).toBeNull();
    expect(screen.getByText("12")).toBeTruthy();

    // Switching back to en updates dynamically
    await act(async () => {
      await setLanguage("en");
    });
    rerender(
      <TranslationProvider>
        <CustomTooltip
          active
          activeKey={null}
          label="Mobile App"
          payload={payload}
          itemKeys={["count"]}
          itemLabels={{ count: enReporting.reporting.analytics.count }}
          itemDotColors={{ count: "#3f76ff" }}
        />
      </TranslationProvider>
    );

    expect(screen.getByText("Count:")).toBeTruthy();
    expect(screen.queryByText("数量：")).toBeNull();
  });
});
