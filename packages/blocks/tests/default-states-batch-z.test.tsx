/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { getLocalizedStateName, getStateSearchText, i18nInstance, initPromise, setLanguage } from "@plane/i18n";
import type { IState } from "@plane/types";
import { getStateMultiSelectConfig } from "@plane/utils";
import { ConfirmDialog } from "../src/dialog";
import { Select } from "../src/select";
import { PropertiesOverflowRow } from "../src/work-item-properties";
import type { WorkItemPropertyEntry } from "../src/work-item-properties";

const makeState = (overrides: Partial<IState> = {}): IState => ({
  id: "state-todo",
  name: "Todo",
  color: "#60646C",
  group: "unstarted",
  default: false,
  description: "",
  sequence: 25000,
  project_id: "proj-1",
  workspace_id: "ws-1",
  default_state_key: "todo",
  ...overrides,
});

describe("Default states UI integration (Select bilingual search, ConfirmDialog, PropertiesOverflowRow)", () => {
  beforeAll(async () => {
    await initPromise;
  });

  afterEach(async () => {
    await setLanguage("en");
  });

  it("Select matches both zh-CN label and English original name via getOptionSearchText without aliasing custom states", async () => {
    await setLanguage("zh-CN");
    const t = i18nInstance.t.bind(i18nInstance);
    const user = userEvent.setup();

    const options = [
      makeState({ id: "sys-todo", name: "Todo", default_state_key: "todo" }),
      makeState({ id: "custom-todo", name: "Todo", default_state_key: null }),
      makeState({ id: "sys-done", name: "Done", group: "completed", default_state_key: "done" }),
    ];

    render(
      <Select<IState>
        getValues={() => options}
        value={null}
        onChange={vi.fn()}
        getOptionValue={(s) => s.id}
        getOptionLabel={(s) => getLocalizedStateName(t, s)}
        getOptionSearchText={(s) => getStateSearchText(t, s)}
        placeholder="选择状态"
        searchPlaceholder="搜索状态"
        defaultOpen
        lazyMount={false}
      >
        <Select.Trigger variant="pill-md">
          <Select.Value />
        </Select.Trigger>
      </Select>
    );

    const searchInput = await screen.findByRole("combobox", { name: "搜索状态" });

    // Searching English "Todo" in zh-CN locale matches both system "未开始" (original "Todo") and custom "Todo"
    await user.type(searchInput, "Todo");
    await waitFor(() => {
      expect(screen.getByRole("option", { name: "未开始" })).toBeTruthy();
      expect(screen.getByRole("option", { name: "Todo" })).toBeTruthy();
      expect(screen.queryByRole("option", { name: "已完成" })).toBeNull();
    });

    // Searching Chinese "未开始" matches ONLY the system default state, never the custom same-name "Todo"
    await user.clear(searchInput);
    await user.type(searchInput, "未开始");
    await waitFor(() => {
      expect(screen.getByRole("option", { name: "未开始" })).toBeTruthy();
      expect(screen.queryByRole("option", { name: "Todo" })).toBeNull();
    });
  });

  it("ConfirmDialog renders localized default state name and raw custom state name on delete confirmation", async () => {
    await setLanguage("zh-CN");
    const t = i18nInstance.t.bind(i18nInstance);

    const defaultDone = makeState({ id: "sys-done", name: "Done", group: "completed", default_state_key: "done" });
    const customDone = makeState({ id: "custom-done", name: "Done", group: "completed", default_state_key: null });

    const { rerender } = render(
      <ConfirmDialog
        isOpen
        handleClose={vi.fn()}
        handleSubmit={vi.fn()}
        title={t("project_settings.states.delete_title")}
        content={
          <>{t("management.states.delete.confirm_description", { name: getLocalizedStateName(t, defaultDone) })}</>
        }
      />
    );

    expect(screen.getByText(/已完成/)).toBeTruthy();
    expect(screen.queryByText(/Done/)).toBeNull();

    rerender(
      <ConfirmDialog
        isOpen
        handleClose={vi.fn()}
        handleSubmit={vi.fn()}
        title={t("project_settings.states.delete_title")}
        content={
          <>{t("management.states.delete.confirm_description", { name: getLocalizedStateName(t, customDone) })}</>
        }
      />
    );

    expect(screen.getByText(/Done/)).toBeTruthy();
  });

  it("PropertiesOverflowRow collapsed menu preview renders localized state name and updates after rename", async () => {
    await setLanguage("zh-CN");
    const t = i18nInstance.t.bind(i18nInstance);
    const user = userEvent.setup();

    const buildEntry = (state: IState): WorkItemPropertyEntry => {
      const displayName = getLocalizedStateName(t, state);
      return {
        key: "state",
        hidePriority: 1,
        measureKey: displayName,
        chip: <span>{displayName}</span>,
        menuRow: {
          label: t("common.state"),
          preview: displayName,
        },
      };
    };

    const defaultDone = makeState({ id: "sys-done", name: "Done", group: "completed", default_state_key: "done" });
    const renamedDone = makeState({ id: "sys-done", name: "已归档", group: "completed", default_state_key: null });

    const { rerender } = render(
      <PropertiesOverflowRow
        entries={[buildEntry(defaultDone)]}
        availableWidth={0}
        menuLabel={t("common.properties")}
        getTriggerAriaLabel={(count) => `+${count}`}
        remeasureKey="zh-CN"
      />
    );

    // Open collapsed "+1" properties menu
    await user.click(screen.getByRole("button", { name: "+1" }));
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByText("已完成")).toBeTruthy();
    expect(within(menu).queryByText("Done")).toBeNull();

    // After rename (default_state_key=null), collapsed preview immediately reflects custom name
    rerender(
      <PropertiesOverflowRow
        entries={[buildEntry(renamedDone)]}
        availableWidth={0}
        menuLabel={t("common.properties")}
        getTriggerAriaLabel={(count) => `+${count}`}
        remeasureKey="zh-CN"
      />
    );

    expect(within(screen.getByRole("menu")).getByText("已归档")).toBeTruthy();
    expect(within(screen.getByRole("menu")).queryByText("已完成")).toBeNull();
  });

  it("getStateMultiSelectConfig builds bilingual searchText options for rich filters while preserving raw state ids", async () => {
    await setLanguage("zh-CN");
    const t = i18nInstance.t.bind(i18nInstance);

    const states = [
      makeState({ id: "sys-todo", name: "Todo", default_state_key: "todo" }),
      makeState({ id: "custom-todo", name: "Todo", default_state_key: null }),
    ];

    const config = getStateMultiSelectConfig(
      {
        label: "状态",
        isEnabled: true,
        states,
        getOptionLabel: (state) => getLocalizedStateName(t, state),
        getOptionSearchText: (state) => getStateSearchText(t, state),
      },
      "exact"
    );
    const options = await config.getOptions();

    expect(options).toEqual([
      expect.objectContaining({ id: "sys-todo", value: "sys-todo", label: "未开始", searchText: "未开始 Todo" }),
      expect.objectContaining({ id: "custom-todo", value: "custom-todo", label: "Todo", searchText: "Todo" }),
    ]);
  });
});
