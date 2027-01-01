/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { SPREADSHEET_PROPERTY_DETAILS } from "@plane/constants";
import { initPromise, setLanguage, TranslationProvider } from "@plane/i18n";
import type { IIssueDisplayFilterOptions, IIssueDisplayProperties } from "@plane/types";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../apps/web/components/issues/issue-layouts/utils", () => ({
  SpreadSheetPropertyIcon: ({ iconKey, className }: { iconKey: string; className?: string }) => (
    <span data-testid={`icon-${iconKey}`} className={className} />
  ),
}));

import { HeaderColumn } from "../../../apps/web/components/issues/issue-layouts/spreadsheet/columns/header-column";

type TColumnProperty = keyof IIssueDisplayProperties;

const EXPECTED_MENU_LABELS: Partial<
  Record<
    TColumnProperty,
    {
      zh: [string, string];
      en: [string, string];
    }
  >
> = {
  assignee: { zh: ["A → Z", "Z → A"], en: ["A → Z", "Z → A"] },
  created_on: { zh: ["新 → 旧", "旧 → 新"], en: ["New → Old", "Old → New"] },
  due_date: { zh: ["新 → 旧", "旧 → 新"], en: ["New → Old", "Old → New"] },
  estimate: { zh: ["低 → 高", "高 → 低"], en: ["Low → High", "High → Low"] },
  labels: { zh: ["A → Z", "Z → A"], en: ["A → Z", "Z → A"] },
  modules: { zh: ["A → Z", "Z → A"], en: ["A → Z", "Z → A"] },
  cycle: { zh: ["A → Z", "Z → A"], en: ["A → Z", "Z → A"] },
  priority: { zh: ["无 → 紧急", "紧急 → 无"], en: ["None → Urgent", "Urgent → None"] },
  start_date: { zh: ["新 → 旧", "旧 → 新"], en: ["New → Old", "Old → New"] },
  state: { zh: ["A → Z", "Z → A"], en: ["A → Z", "Z → A"] },
  updated_on: { zh: ["新 → 旧", "旧 → 新"], en: ["New → Old", "Old → New"] },
  link: { zh: ["多 → 少", "少 → 多"], en: ["Most → Least", "Least → Most"] },
  attachment_count: { zh: ["多 → 少", "少 → 多"], en: ["Most → Least", "Least → Most"] },
  sub_issue_count: { zh: ["多 → 少", "少 → 多"], en: ["Most → Least", "Least → Most"] },
};

const ALL_PROPERTIES = Object.keys(SPREADSHEET_PROPERTY_DETAILS) as TColumnProperty[];

function StatefulHeaderColumnHarness({
  property,
  initialOrderBy = "-created_at",
  onFilterUpdate,
  onClose = () => {},
}: {
  property: TColumnProperty;
  initialOrderBy?: IIssueDisplayFilterOptions["order_by"];
  onFilterUpdate: (data: Partial<IIssueDisplayFilterOptions>) => void;
  onClose?: () => void;
}) {
  const [displayFilters, setDisplayFilters] = useState<IIssueDisplayFilterOptions>({
    order_by: initialOrderBy,
  });

  const handleUpdate = (data: Partial<IIssueDisplayFilterOptions>) => {
    setDisplayFilters((prev) => ({ ...prev, ...data }));
    onFilterUpdate(data);
  };

  return (
    <TranslationProvider>
      <HeaderColumn
        property={property}
        displayFilters={displayFilters}
        handleDisplayFilterUpdate={handleUpdate}
        onClose={onClose}
      />
    </TranslationProvider>
  );
}

describe("Spreadsheet HeaderColumn i18n (S2)", () => {
  beforeAll(async () => {
    await initPromise;
  });

  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(async () => {
    window.localStorage.clear();
    await act(async () => {
      await setLanguage("en");
    });
  });

  it("covers all 14 spreadsheet columns defined in SPREADSHEET_PROPERTY_DETAILS", () => {
    expect(ALL_PROPERTIES).toHaveLength(14);
  });

  it.each(ALL_PROPERTIES)(
    "renders and clicks %s ascending and descending sort options in zh-CN with unchanged order_by and storage values",
    async (property) => {
      await act(async () => {
        await setLanguage("zh-CN");
      });

      const user = userEvent.setup();
      const details = SPREADSHEET_PROPERTY_DETAILS[property];
      const expectedLabels = EXPECTED_MENU_LABELS[property];
      if (!details || !expectedLabels) {
        throw new Error(`Missing test metadata for property: ${property}`);
      }
      const [expectedAscLabel, expectedDescLabel] = expectedLabels.zh;
      const handleFilterUpdate = vi.fn<(data: Partial<IIssueDisplayFilterOptions>) => void>();

      render(<StatefulHeaderColumnHarness property={property} onFilterUpdate={handleFilterUpdate} />);

      // Open menu and verify both direction labels in zh-CN
      const trigger = screen.getByRole("button");
      await user.click(trigger);

      const ascItem = await screen.findByRole("menuitemradio", { name: expectedAscLabel });
      const descItem = screen.getByRole("menuitemradio", { name: expectedDescLabel });
      expect(ascItem.getAttribute("aria-checked")).toBe("false");
      expect(descItem.getAttribute("aria-checked")).toBe("false");

      // Click ascending option
      await user.click(ascItem);
      expect(handleFilterUpdate).toHaveBeenLastCalledWith({ order_by: details.ascendingOrderKey });
      expect(window.localStorage.getItem("spreadsheetViewSorting")).toBe(
        JSON.stringify(`${details.ascendingOrderKey}_${property}`)
      );
      expect(window.localStorage.getItem("spreadsheetViewActiveSortingProperty")).toBe(
        JSON.stringify(details.ascendingOrderKey === "-created_at" ? "" : property)
      );

      // Re-open menu, verify ascending is checked, and click descending option
      await user.click(trigger);
      const ascItemChecked = await screen.findByRole("menuitemradio", { name: expectedAscLabel });
      const descItemAgain = screen.getByRole("menuitemradio", { name: expectedDescLabel });
      expect(ascItemChecked.getAttribute("aria-checked")).toBe("true");
      expect(descItemAgain.getAttribute("aria-checked")).toBe("false");

      await user.click(descItemAgain);
      expect(handleFilterUpdate).toHaveBeenLastCalledWith({ order_by: details.descendingOrderKey });
      expect(window.localStorage.getItem("spreadsheetViewSorting")).toBe(
        JSON.stringify(`${details.descendingOrderKey}_${property}`)
      );
      expect(window.localStorage.getItem("spreadsheetViewActiveSortingProperty")).toBe(
        JSON.stringify(details.descendingOrderKey === "-created_at" ? "" : property)
      );
    }
  );

  it.each(ALL_PROPERTIES)("preserves %s English sort labels and order_by behavior in en", async (property) => {
    await act(async () => {
      await setLanguage("en");
    });

    const user = userEvent.setup();
    const details = SPREADSHEET_PROPERTY_DETAILS[property];
    const expectedLabels = EXPECTED_MENU_LABELS[property];
    if (!details || !expectedLabels) {
      throw new Error(`Missing test metadata for property: ${property}`);
    }
    const [expectedAscLabel, expectedDescLabel] = expectedLabels.en;
    const handleFilterUpdate = vi.fn<(data: Partial<IIssueDisplayFilterOptions>) => void>();

    render(<StatefulHeaderColumnHarness property={property} onFilterUpdate={handleFilterUpdate} />);

    const trigger = screen.getByRole("button");
    await user.click(trigger);

    const ascItem = await screen.findByRole("menuitemradio", { name: expectedAscLabel });
    const descItem = screen.getByRole("menuitemradio", { name: expectedDescLabel });
    expect(ascItem).toBeTruthy();
    expect(descItem).toBeTruthy();

    await user.click(ascItem);
    expect(handleFilterUpdate).toHaveBeenLastCalledWith({ order_by: details.ascendingOrderKey });

    await user.click(trigger);
    const descItemAgain = await screen.findByRole("menuitemradio", { name: expectedDescLabel });
    await user.click(descItemAgain);
    expect(handleFilterUpdate).toHaveBeenLastCalledWith({ order_by: details.descendingOrderKey });
  });

  it("persists selected state across remount, clears sorting, and switches zh-CN -> en -> zh-CN without mutating order_by or storage", async () => {
    await act(async () => {
      await setLanguage("zh-CN");
    });

    const user = userEvent.setup();
    const handleFilterUpdate = vi.fn<(data: Partial<IIssueDisplayFilterOptions>) => void>();

    const firstRender = render(<StatefulHeaderColumnHarness property="priority" onFilterUpdate={handleFilterUpdate} />);

    // Select descending priority in zh-CN
    await user.click(screen.getByRole("button"));
    await user.click(await screen.findByRole("menuitemradio", { name: "紧急 → 无" }));

    expect(handleFilterUpdate).toHaveBeenLastCalledWith({ order_by: "-priority" });
    expect(window.localStorage.getItem("spreadsheetViewSorting")).toBe(JSON.stringify("-priority_priority"));
    expect(window.localStorage.getItem("spreadsheetViewActiveSortingProperty")).toBe(JSON.stringify("priority"));

    // Unmount and remount to verify localStorage persistence
    firstRender.unmount();

    render(
      <StatefulHeaderColumnHarness property="priority" initialOrderBy="-priority" onFilterUpdate={handleFilterUpdate} />
    );

    const trigger = screen.getByRole("button");
    await user.click(trigger);

    // Selected option and clear sorting are visible in zh-CN
    const zhDescItem = await screen.findByRole("menuitemradio", { name: "紧急 → 无" });
    const zhAscItem = screen.getByRole("menuitemradio", { name: "无 → 紧急" });
    expect(zhDescItem.getAttribute("aria-checked")).toBe("true");
    expect(zhAscItem.getAttribute("aria-checked")).toBe("false");
    expect(screen.getByRole("menuitem", { name: "清除排序" })).toBeTruthy();

    // Switch dynamically zh-CN -> en while mounted
    await act(async () => {
      await setLanguage("en");
    });

    await waitFor(() => {
      expect(screen.getByRole("menuitemradio", { name: "None → Urgent" }).getAttribute("aria-checked")).toBe("false");
      expect(screen.getByRole("menuitemradio", { name: "Urgent → None" }).getAttribute("aria-checked")).toBe("true");
      expect(screen.getByRole("menuitem", { name: "Clear sorting" })).toBeTruthy();
    });

    // Storage values remain completely unchanged across language switches
    expect(window.localStorage.getItem("spreadsheetViewSorting")).toBe(JSON.stringify("-priority_priority"));
    expect(window.localStorage.getItem("spreadsheetViewActiveSortingProperty")).toBe(JSON.stringify("priority"));

    // Switch dynamically en -> zh-CN while mounted
    await act(async () => {
      await setLanguage("zh-CN");
    });

    await waitFor(() => {
      expect(screen.getByRole("menuitemradio", { name: "无 → 紧急" }).getAttribute("aria-checked")).toBe("false");
      expect(screen.getByRole("menuitemradio", { name: "紧急 → 无" }).getAttribute("aria-checked")).toBe("true");
      expect(screen.getByRole("menuitem", { name: "清除排序" })).toBeTruthy();
    });
    expect(window.localStorage.getItem("spreadsheetViewSorting")).toBe(JSON.stringify("-priority_priority"));
    expect(window.localStorage.getItem("spreadsheetViewActiveSortingProperty")).toBe(JSON.stringify("priority"));

    // Click clear sorting and verify reset to -created_at and empty activeSortingProperty
    await user.click(screen.getByRole("menuitem", { name: "清除排序" }));
    expect(handleFilterUpdate).toHaveBeenLastCalledWith({ order_by: "-created_at" });
    expect(window.localStorage.getItem("spreadsheetViewSorting")).toBe(JSON.stringify("-created_at_priority"));
    expect(window.localStorage.getItem("spreadsheetViewActiveSortingProperty")).toBe(JSON.stringify(""));

    // Re-open menu and verify clear sorting is no longer shown and neither sort item is checked
    await user.click(trigger);
    const resetAscItem = await screen.findByRole("menuitemradio", { name: "无 → 紧急" });
    const resetDescItem = screen.getByRole("menuitemradio", { name: "紧急 → 无" });
    expect(resetAscItem.getAttribute("aria-checked")).toBe("false");
    expect(resetDescItem.getAttribute("aria-checked")).toBe("false");
    expect(screen.queryByRole("menuitem", { name: "清除排序" })).toBeNull();
  });
});
