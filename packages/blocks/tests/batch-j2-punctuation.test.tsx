/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import React from "react";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { initPromise, setLanguage, TranslationProvider } from "@plane/i18n";

const {
  mockProjectsById,
  mockLabelsById,
  mockModulesById,
  mockPublishSettings,
  mockRouterPush,
  mockFetchProjectLabels,
  mockFetchPublishSettings,
  mockToggleSidebar,
  mockInstanceState,
} = vi.hoisted(() => ({
  mockProjectsById: new Map<string, { id: string; name: string; identifier: string }>(),
  mockLabelsById: new Map<string, { id: string; name: string; color: string }>(),
  mockModulesById: new Map<
    string,
    {
      id: string;
      name?: string | null;
      project_id: string;
      status: string;
      start_date?: string | null;
      target_date?: string | null;
    }
  >(),
  mockPublishSettings: {
    current: null as Record<string, unknown> | null,
  },
  mockRouterPush: vi.fn(),
  mockFetchProjectLabels: vi.fn(),
  mockFetchPublishSettings: vi.fn(),
  mockToggleSidebar: vi.fn(),
  mockInstanceState: {
    current_version: "1.5.2",
  },
}));

vi.mock("@makeplane/propel/components/tooltip", () => ({
  Tooltip: ({ label, disabled, children }: { label?: string; disabled?: boolean; children: React.ReactNode }) => (
    <div data-testid="mock-tooltip" data-tooltip-label={label ?? ""} data-tooltip-disabled={String(!!disabled)}>
      {children}
    </div>
  ),
}));

vi.mock("@makeplane/propel/elements/tooltip", () => ({
  TooltipPopup: ({ children }: { children: React.ReactNode }) => <div data-testid="tooltip-popup">{children}</div>,
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ workspaceSlug: "demo-ws" }),
}));

vi.mock("@/hooks/use-platform-os", () => ({
  usePlatformOS: () => ({ isMobile: false }),
}));

vi.mock("@/hooks/use-app-router", () => ({
  useAppRouter: () => ({ push: mockRouterPush }),
}));

vi.mock("@/hooks/store/use-project", () => ({
  useProject: () => ({
    getProjectById: (id: string) => mockProjectsById.get(id),
  }),
}));

vi.mock("@/hooks/store/use-label", () => ({
  useLabel: () => ({
    getLabelById: (id: string) => mockLabelsById.get(id),
    fetchProjectLabels: mockFetchProjectLabels,
  }),
}));

vi.mock("@/hooks/store/use-module", () => ({
  useModule: () => ({
    getModuleById: (id: string) => mockModulesById.get(id),
  }),
}));

vi.mock("@/hooks/store/use-project-publish", () => ({
  useProjectPublish: () => ({
    fetchPublishSettings: mockFetchPublishSettings,
    getPublishSettingsByProjectID: () => mockPublishSettings.current,
    publishProject: vi.fn(),
    updatePublishSettings: vi.fn(),
    unPublishProject: vi.fn(),
    fetchSettingsLoader: false,
  }),
}));

vi.mock("@/hooks/store", () => ({
  useInstance: () => ({ instance: mockInstanceState }),
  useTheme: () => ({ isSidebarCollapsed: false, toggleSidebar: mockToggleSidebar }),
}));

vi.mock("@/app/compat/next/helper", () => ({
  ensureTrailingSlash: (url: string) => (url.endsWith("/") ? url : `${url}/`),
}));

import { ProjectSelect as AnalyticsProjectSelect } from "../../../apps/web/components/analytics/select/project";
import { LabelsStepDownChip } from "../../../apps/web/components/issues/issue-layouts/properties/label-step-down";
import { ViewIssueLabel } from "../../../apps/web/components/issues/label";
import { ModuleGanttBlock } from "../../../apps/web/components/modules/gantt-chart/blocks";
import { PublishProjectModal } from "../../../apps/web/components/project/publish-project/modal";
import { ReadonlyLabels } from "../../../apps/web/components/readonly/labels";
import { SelectedOptionsDisplay } from "../../../apps/web/components/rich-filters/filter-value-input/select/selected-options-display";
import { CustomTooltip } from "../src/charts/components/tooltip";
import { CustomPieChartTooltip } from "../src/charts/pie-chart/tooltip";
import { DateSelectShell } from "../src/property-select/date-select-shell";
import { MemberSelect } from "../src/property-select/member-select";
import { ModuleSelect } from "../src/property-select/module-select";
import { ProjectSelect as BlockProjectSelect } from "../src/property-select/project-select";
import { Select } from "../src/select/select";
import { WorkItemPropertyCountChip } from "../src/work-item-properties/count-chip";

const SPECIAL_A = "Alpha, {v1}";
const SPECIAL_B = "Beta, {v2}";
const SPECIAL_C = "Gamma, {v3}";

async function switchLang(lang: "en" | "zh-CN") {
  await act(async () => {
    await setLanguage(lang);
  });
}

describe("Batch J2: bilingual punctuation & summary regression tests", () => {
  beforeAll(async () => {
    await initPromise;
  });

  beforeEach(async () => {
    mockProjectsById.clear();
    mockLabelsById.clear();
    mockModulesById.clear();
    mockPublishSettings.current = null;
    await switchLang("en");
  });

  afterEach(async () => {
    cleanup();
    await switchLang("en");
  });

  describe("Blocks: SelectTrigger, SelectValue, DateSelectShell, PropertySelects, CountChip, Charts", () => {
    it("SelectTrigger & SelectValue switch separators, accessible names, tooltips, and selected counts across empty, single, multi, special chars, and clear", async () => {
      type Opt = { id: string; name: string };
      const allOpts: Opt[] = [
        { id: "a", name: SPECIAL_A },
        { id: "b", name: SPECIAL_B },
        { id: "c", name: SPECIAL_C },
      ];

      const renderPicker = (selected: Opt[]) => (
        <TranslationProvider>
          <Select<Opt>
            multiple
            getValues={() => allOpts}
            value={selected}
            onChange={vi.fn()}
            getOptionValue={(o) => o.id}
            getOptionLabel={(o) => o.name}
            placeholder="Items"
          >
            <Select.Trigger<Opt> variant="select-md" tooltip={{ heading: "Items", emptyContent: "None" }}>
              <Select.Value />
            </Select.Trigger>
          </Select>
        </TranslationProvider>
      );

      // Empty
      const { rerender } = render(renderPicker([]));
      expect(screen.getByRole("button", { name: "Items" })).toBeTruthy();
      expect(screen.getByTestId("mock-tooltip").getAttribute("data-tooltip-label")).toBe("Items: None");

      await switchLang("zh-CN");
      rerender(renderPicker([]));
      expect(screen.getByTestId("mock-tooltip").getAttribute("data-tooltip-label")).toBe("Items：None");

      // Single item with comma & braces
      await switchLang("en");
      rerender(renderPicker([allOpts[0]]));
      expect(screen.getByRole("button", { name: `Items, ${SPECIAL_A}` })).toBeTruthy();
      expect(screen.getByTestId("mock-tooltip").getAttribute("data-tooltip-label")).toBe(`Items: ${SPECIAL_A}`);

      await switchLang("zh-CN");
      rerender(renderPicker([allOpts[0]]));
      expect(screen.getByRole("button", { name: `Items：${SPECIAL_A}` })).toBeTruthy();
      expect(screen.getByTestId("mock-tooltip").getAttribute("data-tooltip-label")).toBe(`Items：${SPECIAL_A}`);

      // Two items (inline summary)
      await switchLang("en");
      rerender(renderPicker([allOpts[0], allOpts[1]]));
      expect(screen.getByText(`${SPECIAL_A}, ${SPECIAL_B}`)).toBeTruthy();
      expect(screen.getByRole("button", { name: `Items, ${SPECIAL_A}, ${SPECIAL_B}` })).toBeTruthy();
      expect(screen.getByTestId("mock-tooltip").getAttribute("data-tooltip-label")).toBe(
        `Items: ${SPECIAL_A}, ${SPECIAL_B}`
      );

      await switchLang("zh-CN");
      rerender(renderPicker([allOpts[0], allOpts[1]]));
      expect(screen.getByText(`${SPECIAL_A}、${SPECIAL_B}`)).toBeTruthy();
      expect(screen.getByRole("button", { name: `Items：${SPECIAL_A}、${SPECIAL_B}` })).toBeTruthy();
      expect(screen.getByTestId("mock-tooltip").getAttribute("data-tooltip-label")).toBe(
        `Items：${SPECIAL_A}、${SPECIAL_B}`
      );

      // Three items (count summary)
      await switchLang("en");
      rerender(renderPicker(allOpts));
      expect(screen.getByText("3 selected")).toBeTruthy();

      await switchLang("zh-CN");
      rerender(renderPicker(allOpts));
      expect(screen.getByText("已选择 3 项")).toBeTruthy();

      // Clear back to empty
      rerender(renderPicker([]));
      expect(screen.getByRole("button", { name: "Items" })).toBeTruthy();
      expect(screen.getByTestId("mock-tooltip").getAttribute("data-tooltip-label")).toBe("Items：None");
    });

    it("SelectTrigger search-input chip remove button localizes aria-label with special characters", async () => {
      type Opt = { id: string; name: string };
      const allOpts: Opt[] = [{ id: "a", name: SPECIAL_A }];

      const view = (
        <TranslationProvider>
          <Select<Opt>
            multiple
            lazyMount={false}
            getValues={() => allOpts}
            value={allOpts}
            onChange={vi.fn()}
            getOptionValue={(o) => o.id}
            getOptionLabel={(o) => o.name}
          >
            <Select.Trigger<Opt> variant="search-input" />
          </Select>
        </TranslationProvider>
      );

      const { rerender } = render(view);
      expect(screen.getByRole("button", { name: `Remove ${SPECIAL_A}` })).toBeTruthy();

      await switchLang("zh-CN");
      rerender(view);
      expect(screen.getByRole("button", { name: `移除：${SPECIAL_A}` })).toBeTruthy();
    });

    it("DateSelectShell localizes tooltip colon and avoids dangling colon when value is empty", async () => {
      const renderShell = (tooltipContent: string, placeholder = "") => (
        <TranslationProvider>
          <DateSelectShell
            variant="select-md"
            isOpen={false}
            onOpenChange={vi.fn()}
            label={tooltipContent || placeholder}
            isEmpty={!tooltipContent}
            showTooltip
            tooltipHeading="Due date"
            tooltipContent={tooltipContent}
            placeholder={placeholder}
            canClear={false}
            onClear={vi.fn()}
          >
            <div />
          </DateSelectShell>
        </TranslationProvider>
      );

      const { rerender } = render(renderShell(SPECIAL_A));
      expect(screen.getByTestId("mock-tooltip").getAttribute("data-tooltip-label")).toBe(`Due date: ${SPECIAL_A}`);

      await switchLang("zh-CN");
      rerender(renderShell(SPECIAL_A));
      expect(screen.getByTestId("mock-tooltip").getAttribute("data-tooltip-label")).toBe(`Due date：${SPECIAL_A}`);

      // Empty value: no dangling colon
      rerender(renderShell("", ""));
      expect(screen.getByTestId("mock-tooltip").getAttribute("data-tooltip-label")).toBe("Due date");
    });

    it("MemberSelect, ModuleSelect, and ProjectSelect localize list separator while preserving #18 boundary", async () => {
      const memberView = (
        <TranslationProvider>
          <MemberSelect
            multiple
            variant="select-md"
            getValues={() => Promise.resolve({ results: [], next_page_results: false })}
            value={[
              { id: "1", display_name: SPECIAL_A },
              { id: "2", display_name: SPECIAL_B },
            ]}
            onChange={vi.fn()}
          />
        </TranslationProvider>
      );

      const { rerender } = render(memberView);
      expect(screen.getByText(`${SPECIAL_A}, ${SPECIAL_B}`)).toBeTruthy();

      await switchLang("zh-CN");
      rerender(memberView);
      expect(screen.getByText(`${SPECIAL_A}、${SPECIAL_B}`)).toBeTruthy();

      cleanup();
      await switchLang("en");

      const moduleView = (
        <TranslationProvider>
          <ModuleSelect
            multiple
            variant="select-ghost-md"
            getValues={() => Promise.resolve({ results: [], next_page_results: false })}
            value={[
              { id: "m1", name: SPECIAL_A },
              { id: "m2", name: SPECIAL_B },
            ]}
            onChange={vi.fn()}
          />
        </TranslationProvider>
      );
      const mod = render(moduleView);
      expect(screen.getByRole("button", { name: `${SPECIAL_A}, ${SPECIAL_B}` })).toBeTruthy();
      await switchLang("zh-CN");
      mod.rerender(moduleView);
      expect(screen.getByRole("button", { name: `${SPECIAL_A}、${SPECIAL_B}` })).toBeTruthy();

      cleanup();
      await switchLang("en");

      const projectView = (
        <TranslationProvider>
          <BlockProjectSelect
            multiple
            variant="select-md"
            getValues={() => Promise.resolve({ results: [], next_page_results: false })}
            value={[
              { id: "p1", name: SPECIAL_A },
              { id: "p2", name: SPECIAL_B },
            ]}
            onChange={vi.fn()}
          />
        </TranslationProvider>
      );
      const proj = render(projectView);
      expect(screen.getByRole("button", { name: `${SPECIAL_A}, ${SPECIAL_B}` })).toBeTruthy();
      await switchLang("zh-CN");
      proj.rerender(projectView);
      expect(screen.getByRole("button", { name: `${SPECIAL_A}、${SPECIAL_B}` })).toBeTruthy();
    });

    it("WorkItemPropertyCountChip localizes colon for both readonly img and interactive button", async () => {
      const onClick = vi.fn();
      const renderChips = () => (
        <TranslationProvider>
          <div>
            <WorkItemPropertyCountChip icon={<svg />} count={3} label="Attachments" />
            <WorkItemPropertyCountChip icon={<svg />} count={2} label="Links" onClick={onClick} />
          </div>
        </TranslationProvider>
      );

      const { rerender } = render(renderChips());
      expect(screen.getByRole("img", { name: "Attachments: 3" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Links: 2" })).toBeTruthy();

      await switchLang("zh-CN");
      rerender(renderChips());
      expect(screen.getByRole("img", { name: "Attachments：3" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Links：2" })).toBeTruthy();
    });

    it("CustomTooltip and CustomPieChartTooltip localize trailing colon without altering values or icons", async () => {
      const renderCharts = () => (
        <TranslationProvider>
          <div>
            <CustomTooltip
              active
              label="Sprint"
              payload={[{ dataKey: "done", value: 7, name: SPECIAL_A }]}
              itemKeys={["done"]}
              itemLabels={{ done: SPECIAL_A }}
              itemDotColors={{ done: "#22c55e" }}
            />
            <CustomPieChartTooltip
              dotColor="#3b82f6"
              label="Status"
              payload={[
                { dataKey: "todo", value: 5, name: SPECIAL_B },
                { dataKey: "zero-name", value: 11, name: 0 },
                { dataKey: "empty-name", value: 13, name: "" },
                { dataKey: "undefined-name", value: 17, name: undefined },
                { dataKey: "null-name", value: 19, name: null as unknown as string },
              ]}
            />
          </div>
        </TranslationProvider>
      );

      const { rerender } = render(renderCharts());
      expect(screen.getByText(`${SPECIAL_A}:`)).toBeTruthy();
      expect(screen.getByText(`${SPECIAL_B}:`)).toBeTruthy();
      expect(screen.getByText("0:")).toBeTruthy();
      expect(screen.getByText("7")).toBeTruthy();
      expect(screen.getByText("5")).toBeTruthy();
      expect(screen.getByText("11")).toBeTruthy();
      expect(screen.getByText("13")).toBeTruthy();
      expect(screen.getByText("17")).toBeTruthy();
      expect(screen.getByText("19")).toBeTruthy();
      expect(screen.queryByText(":")).toBeNull();
      expect(screen.queryByText("：")).toBeNull();

      await switchLang("zh-CN");
      rerender(renderCharts());
      expect(screen.getByText(`${SPECIAL_A}：`)).toBeTruthy();
      expect(screen.getByText(`${SPECIAL_B}：`)).toBeTruthy();
      expect(screen.getByText("0：")).toBeTruthy();
      expect(screen.getByText("7")).toBeTruthy();
      expect(screen.getByText("5")).toBeTruthy();
      expect(screen.getByText("11")).toBeTruthy();
      expect(screen.getByText("13")).toBeTruthy();
      expect(screen.getByText("17")).toBeTruthy();
      expect(screen.getByText("19")).toBeTruthy();
      expect(screen.queryByText(":")).toBeNull();
      expect(screen.queryByText("：")).toBeNull();
    });
  });

  describe("Web: analytics project select, labels, readonly labels, rich filters, publish modal, module gantt", () => {
    it("Analytics ProjectSelect switches list separator and preserves special names", async () => {
      mockProjectsById.set("p1", { id: "p1", name: SPECIAL_A, identifier: "PA" });
      mockProjectsById.set("p2", { id: "p2", name: SPECIAL_B, identifier: "PB" });

      const view = (
        <TranslationProvider>
          <AnalyticsProjectSelect value={["p1", "p2"]} onChange={vi.fn()} projectIds={["p1", "p2"]} />
        </TranslationProvider>
      );

      const { rerender } = render(view);
      expect(screen.getByText(`${SPECIAL_A}, ${SPECIAL_B}`)).toBeTruthy();

      await switchLang("zh-CN");
      rerender(view);
      expect(screen.getByText(`${SPECIAL_A}、${SPECIAL_B}`)).toBeTruthy();
    });

    it("LabelsStepDownChip, ViewIssueLabel, and ReadonlyLabels localize label list separators in readonly and editable modes", async () => {
      const labels = [
        { id: "l1", name: SPECIAL_A, color: "#ff0000" },
        { id: "l2", name: SPECIAL_B, color: "#00ff00" },
      ];
      for (const l of labels) mockLabelsById.set(l.id, l);

      const renderAll = (disabled: boolean) => (
        <TranslationProvider>
          <div>
            <LabelsStepDownChip
              labels={labels}
              pillCount={2}
              disabled={disabled}
              renderPicker={() => <button type="button">picker</button>}
            />
            <ViewIssueLabel labelDetails={labels} maxRender={1} />
            <ReadonlyLabels value={["l1", "l2"]} projectId="p1" workspaceSlug="demo-ws" />
          </div>
        </TranslationProvider>
      );

      const { rerender } = render(renderAll(true));
      const enTooltips = screen.getAllByTestId("mock-tooltip").map((el) => el.getAttribute("data-tooltip-label"));
      expect(enTooltips).toEqual([
        `${SPECIAL_A}, ${SPECIAL_B}`,
        `Labels: ${SPECIAL_A}, ${SPECIAL_B}`,
        `Labels: ${SPECIAL_A}, ${SPECIAL_B}`,
      ]);

      await switchLang("zh-CN");
      rerender(renderAll(true));
      const zhTooltips = screen.getAllByTestId("mock-tooltip").map((el) => el.getAttribute("data-tooltip-label"));
      expect(zhTooltips).toEqual([
        `${SPECIAL_A}、${SPECIAL_B}`,
        `标签：${SPECIAL_A}、${SPECIAL_B}`,
        `标签：${SPECIAL_A}、${SPECIAL_B}`,
      ]);

      // Editable mode disables the step-down tooltip
      rerender(renderAll(false));
      expect(screen.getAllByTestId("mock-tooltip")[0].getAttribute("data-tooltip-disabled")).toBe("true");
    });

    it("SelectedOptionsDisplay switches inline separator between ',' and '、' across single and multiple items", async () => {
      const options = [
        { value: "a", label: SPECIAL_A },
        { value: "b", label: SPECIAL_B },
        { value: "c", label: SPECIAL_C },
      ];

      const { rerender } = render(
        <TranslationProvider>
          <SelectedOptionsDisplay selectedValue={["a", "b"]} options={options} displayCount={2} />
        </TranslationProvider>
      );
      expect(screen.getByText(",")).toBeTruthy();

      await switchLang("zh-CN");
      rerender(
        <TranslationProvider>
          <SelectedOptionsDisplay selectedValue={["a", "b"]} options={options} displayCount={2} />
        </TranslationProvider>
      );
      expect(screen.getByText("、")).toBeTruthy();
      expect(screen.queryByText(",")).toBeNull();

      // Single item renders no separator
      rerender(
        <TranslationProvider>
          <SelectedOptionsDisplay selectedValue={["a"]} options={options} displayCount={2} />
        </TranslationProvider>
      );
      expect(screen.queryByText("、")).toBeNull();
    });

    it("PublishProjectModal joins selected layout labels with localized list separator", async () => {
      const view = (
        <TranslationProvider>
          <PublishProjectModal isOpen projectId="p1" onClose={vi.fn()} />
        </TranslationProvider>
      );

      const { rerender } = render(view);
      expect(screen.getByText("List, Board")).toBeTruthy();

      await switchLang("zh-CN");
      rerender(view);
      expect(screen.getByText("列表、看板")).toBeTruthy();
    });

    it("ModuleGanttBlock handles null/empty name and message and uses localized colon when both exist", async () => {
      mockModulesById.set("both", {
        id: "both",
        name: SPECIAL_A,
        project_id: "p1",
        status: "in-progress",
        start_date: "2027-01-01",
        target_date: "2027-01-10",
      });
      mockModulesById.set("name-only", {
        id: "name-only",
        name: SPECIAL_B,
        project_id: "p1",
        status: "backlog",
        start_date: null,
        target_date: null,
      });
      mockModulesById.set("msg-only", {
        id: "msg-only",
        name: "",
        project_id: "p1",
        status: "backlog",
        start_date: "2027-01-01",
        target_date: null,
      });
      mockModulesById.set("empty", {
        id: "empty",
        name: "",
        project_id: "p1",
        status: "backlog",
        start_date: null,
        target_date: null,
      });

      // Both name and message
      const { rerender } = render(
        <TranslationProvider>
          <ModuleGanttBlock moduleId="both" />
        </TranslationProvider>
      );
      const enBoth = screen.getByTestId("mock-tooltip").getAttribute("data-tooltip-label") ?? "";
      expect(enBoth.startsWith(`${SPECIAL_A}: `)).toBe(true);

      await switchLang("zh-CN");
      rerender(
        <TranslationProvider>
          <ModuleGanttBlock moduleId="both" />
        </TranslationProvider>
      );
      const zhBoth = screen.getByTestId("mock-tooltip").getAttribute("data-tooltip-label") ?? "";
      expect(zhBoth.startsWith(`${SPECIAL_A}：`)).toBe(true);

      // Name only -> no dangling colon
      rerender(
        <TranslationProvider>
          <ModuleGanttBlock moduleId="name-only" />
        </TranslationProvider>
      );
      expect(screen.getByTestId("mock-tooltip").getAttribute("data-tooltip-label")).toBe(SPECIAL_B);

      // Message only -> no leading colon
      rerender(
        <TranslationProvider>
          <ModuleGanttBlock moduleId="msg-only" />
        </TranslationProvider>
      );
      const msgOnly = screen.getByTestId("mock-tooltip").getAttribute("data-tooltip-label") ?? "";
      expect(msgOnly.length).toBeGreaterThan(0);
      expect(msgOnly.startsWith("：")).toBe(false);
      expect(msgOnly.startsWith(":")).toBe(false);

      // Both empty -> tooltip disabled
      rerender(
        <TranslationProvider>
          <ModuleGanttBlock moduleId="empty" />
        </TranslationProvider>
      );
      expect(screen.getByTestId("mock-tooltip").getAttribute("data-tooltip-label")).toBe("");
      expect(screen.getByTestId("mock-tooltip").getAttribute("data-tooltip-disabled")).toBe("true");
    });
  });

  describe("Admin: AdminSidebarHelpSection version label", () => {
    it("localizes version colon in help menu across en and zh-CN", async () => {
      const { AdminSidebarHelpSection } =
        await import("../../../apps/admin/app/(all)/(dashboard)/sidebar-help-section");
      const user = userEvent.setup();

      const view = (
        <TranslationProvider>
          <AdminSidebarHelpSection />
        </TranslationProvider>
      );

      const { rerender } = render(view);
      await user.click(screen.getByRole("button", { name: "Help" }));
      expect(await within(document.body).findByText("Version: v1.5.2")).toBeTruthy();

      await switchLang("zh-CN");
      rerender(view);
      expect(await within(document.body).findByText("版本：v1.5.2")).toBeTruthy();
      expect(within(document.body).queryByText("Version: v1.5.2")).toBeNull();
    });
  });
});
