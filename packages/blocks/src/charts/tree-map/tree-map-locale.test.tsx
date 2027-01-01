/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import React from "react";
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CustomTreeMapContent } from "./map-content";
import { TreeMapTooltip } from "./tooltip";

let mockLocale: "en" | "zh-CN" = "en";

vi.mock("@plane/i18n", () => ({
  useTranslation: () => ({
    currentLocale: mockLocale,
    t: (key: string) => key,
    changeLanguage: vi.fn(),
    languages: [
      { label: "English", value: "en" },
      { label: "简体中文", value: "zh-CN" },
    ],
  }),
}));

vi.mock("@makeplane/propel/elements/tooltip", () => ({
  TooltipPopup: ({ children }: { children: React.ReactNode }) => <div data-testid="tooltip-popup">{children}</div>,
}));

describe("TreeMap explicit UI locale number formatting", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    mockLocale = "en";
  });

  it("formats CustomTreeMapContent value using the active UI locale instead of implicit browser locale", () => {
    mockLocale = "zh-CN";
    const toLocaleStringSpy = vi.spyOn(Number.prototype, "toLocaleString");

    render(
      <svg>
        <CustomTreeMapContent x={0} y={0} width={200} height={100} name="Work items" value={12345} label="items" />
      </svg>
    );

    expect(toLocaleStringSpy).toHaveBeenCalledWith("zh-CN");
    expect(toLocaleStringSpy).not.toHaveBeenCalledWith();
  });

  it("formats TreeMapTooltip value using the active UI locale instead of implicit browser locale", () => {
    mockLocale = "en";
    const toLocaleStringSpy = vi.spyOn(Number.prototype, "toLocaleString");

    render(<TreeMapTooltip active payload={[{ payload: { name: "Work items", value: 9876, label: "items" } }]} />);

    expect(toLocaleStringSpy).toHaveBeenCalledWith("en");
    expect(toLocaleStringSpy).not.toHaveBeenCalledWith();
  });
});
