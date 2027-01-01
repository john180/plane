/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { StrictMode, useState } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { initPromise, setLanguage } from "@plane/i18n";
import type { IIntakeState, IState } from "@plane/types";

type TMockProjectStateStore = {
  stateMap: Record<string, IState>;
  projectStateIdsMap: Record<string, string[] | undefined>;
  intakeStateMap: Record<string, IIntakeState>;
  projectIntakeStateIdMap: Record<string, string | undefined>;
  getStateById: (stateId: string | null | undefined) => IState | undefined;
  getProjectStateIds: (projectId: string | null | undefined) => string[] | undefined;
  fetchProjectStates: (workspaceSlug: string, projectId: string) => Promise<IState[]>;
  getIntakeStateById: (stateId: string | null | undefined) => IIntakeState | undefined;
  getProjectIntakeState: (projectId: string | null | undefined) => IIntakeState | undefined;
  fetchProjectIntakeState: (workspaceSlug: string, projectId: string) => Promise<IIntakeState | undefined>;
};

let activeMockStore: TMockProjectStateStore;

vi.mock("@/hooks/store/use-project-state", () => ({
  useProjectState: () => activeMockStore,
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ workspaceSlug: "ws-1" }),
}));

import { IntakeStateSelect } from "../../../apps/web/components/dropdowns/intake-state/intake-state-select";
import { StateSelect } from "../../../apps/web/components/dropdowns/state/state-select";
import { StateForm } from "../../../apps/web/components/project-states/create-update/form";
import { ReadonlyState } from "../../../apps/web/components/readonly/state";

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeState(overrides: Partial<IState> = {}): IState {
  return {
    id: "a",
    name: "Done",
    color: "#46A758",
    group: "completed",
    default: false,
    description: "",
    sequence: 45000,
    order: 0,
    project_id: "proj-1",
    workspace_id: "ws-1",
    default_state_key: "done",
    ...overrides,
  };
}

function makeIntakeState(overrides: Partial<IIntakeState> = {}): IIntakeState {
  return {
    id: "intake-triage",
    name: "Triage",
    color: "#60646C",
    group: "triage",
    default: true,
    description: "",
    sequence: 10000,
    project_id: "proj-1",
    workspace_id: "ws-1",
    default_state_key: "triage",
    ...overrides,
  };
}

function createProjectStateStore(
  fetchImpl: (workspaceSlug: string, projectId: string) => Promise<IState[]>,
  fetchIntakeImpl: (workspaceSlug: string, projectId: string) => Promise<IIntakeState | undefined> = vi.fn(
    async () => undefined
  )
): TMockProjectStateStore {
  const stateMap: Record<string, IState> = {};
  const projectStateIdsMap: Record<string, string[] | undefined> = {};
  const intakeStateMap: Record<string, IIntakeState> = {};
  const projectIntakeStateIdMap: Record<string, string | undefined> = {};
  return {
    stateMap,
    projectStateIdsMap,
    intakeStateMap,
    projectIntakeStateIdMap,
    getStateById: (stateId) => {
      if (!stateId) return undefined;
      return stateMap[stateId];
    },
    getProjectStateIds: (projectId) => {
      if (!projectId) return undefined;
      const ids = projectStateIdsMap[projectId];
      // Return a fresh array instance on each read to mirror StateStore.getProjectStateIds
      return ids === undefined ? undefined : [...ids];
    },
    fetchProjectStates: fetchImpl,
    getIntakeStateById: (stateId) => {
      if (!stateId) return undefined;
      return intakeStateMap[stateId];
    },
    getProjectIntakeState: (projectId) => {
      if (!projectId) return undefined;
      const id = projectIntakeStateIdMap[projectId];
      return id ? intakeStateMap[id] : undefined;
    },
    fetchProjectIntakeState: fetchIntakeImpl,
  };
}

describe("ReadonlyState component regression (StrictMode, empty project, project switch, error)", () => {
  beforeAll(async () => {
    await initPromise;
  });

  beforeEach(async () => {
    await setLanguage("zh-CN");
  });

  afterEach(async () => {
    await setLanguage("en");
  });

  it("exits loader and renders localized default state under React.StrictMode after initial fetch", async () => {
    const deferred = createDeferred<IState[]>();
    let triggerStoreUpdate: (() => void) | undefined;

    const fetchSpy = vi.fn(async (_ws: string, projectId: string) => {
      const states = await deferred.promise;
      for (const state of states) {
        activeMockStore.stateMap[state.id] = state;
      }
      activeMockStore.projectStateIdsMap[projectId] = states.map((s) => s.id);
      triggerStoreUpdate?.();
      return states;
    });

    activeMockStore = createProjectStateStore(fetchSpy);

    function Harness() {
      const [, setRevision] = useState(0);
      triggerStoreUpdate = () => setRevision((r) => r + 1);
      return (
        <StrictMode>
          <ReadonlyState workspaceSlug="ws-1" projectId="proj-1" value="a" />
        </StrictMode>
      );
    }

    const { container } = render(<Harness />);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(container.querySelector(".animate-pulse")).toBeTruthy();

    await act(async () => {
      deferred.resolve([makeState({ id: "a", name: "Done", default_state_key: "done" })]);
      await deferred.promise;
    });

    await waitFor(() => {
      expect(screen.getByText("已完成")).toBeTruthy();
    });
    expect(container.querySelector(".animate-pulse")).toBeNull();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("fetches an empty project only once and exits loader without repeated refetching", async () => {
    let triggerStoreUpdate: (() => void) | undefined;

    const fetchSpy = vi.fn(async (_ws: string, projectId: string) => {
      activeMockStore.projectStateIdsMap[projectId] = [];
      triggerStoreUpdate?.();
      return [];
    });

    activeMockStore = createProjectStateStore(fetchSpy);

    function Harness({ tick }: { tick: number }) {
      const [, setRevision] = useState(0);
      triggerStoreUpdate = () => setRevision((r) => r + 1);
      return (
        <StrictMode>
          <div data-tick={tick}>
            <ReadonlyState workspaceSlug="ws-1" projectId="proj-empty" value="missing" placeholder="无状态" />
          </div>
        </StrictMode>
      );
    }

    const { container, rerender } = render(<Harness tick={1} />);

    await waitFor(() => {
      expect(screen.getByText("无状态")).toBeTruthy();
    });
    expect(container.querySelector(".animate-pulse")).toBeNull();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Re-rendering with the same empty project must not trigger another fetch even when getProjectStateIds returns a new [] reference.
    rerender(<Harness tick={2} />);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("exits loader cleanly when fetchProjectStates fails under React.StrictMode without retry loop", async () => {
    const deferred = createDeferred<IState[]>();
    const fetchSpy = vi.fn(async () => deferred.promise);

    activeMockStore = createProjectStateStore(fetchSpy);

    const { container } = render(
      <StrictMode>
        <ReadonlyState workspaceSlug="ws-1" projectId="proj-err" value="a" placeholder="加载失败回退" />
      </StrictMode>
    );

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(container.querySelector(".animate-pulse")).toBeTruthy();

    await act(async () => {
      deferred.reject(new Error("Network error"));
      await deferred.promise.catch(() => undefined);
    });

    await waitFor(() => {
      expect(screen.getByText("加载失败回退")).toBeTruthy();
    });
    expect(container.querySelector(".animate-pulse")).toBeNull();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("handles switching projects cleanly while an earlier project fetch is still in flight", async () => {
    const proj1Deferred = createDeferred<IState[]>();
    const proj2Deferred = createDeferred<IState[]>();
    let triggerStoreUpdate: (() => void) | undefined;

    const fetchSpy = vi.fn(async (_ws: string, projectId: string) => {
      const states = await (projectId === "proj-1" ? proj1Deferred.promise : proj2Deferred.promise);
      for (const state of states) {
        activeMockStore.stateMap[state.id] = state;
      }
      activeMockStore.projectStateIdsMap[projectId] = states.map((s) => s.id);
      triggerStoreUpdate?.();
      return states;
    });

    activeMockStore = createProjectStateStore(fetchSpy);

    function Harness({ projectId, value }: { projectId: string; value: string }) {
      const [, setRevision] = useState(0);
      triggerStoreUpdate = () => setRevision((r) => r + 1);
      return (
        <StrictMode>
          <ReadonlyState workspaceSlug="ws-1" projectId={projectId} value={value} />
        </StrictMode>
      );
    }

    const { container, rerender } = render(<Harness projectId="proj-1" value="a" />);

    expect(fetchSpy).toHaveBeenCalledWith("ws-1", "proj-1");
    expect(container.querySelector(".animate-pulse")).toBeTruthy();

    // Switch to proj-2 before proj-1 finishes.
    rerender(<Harness projectId="proj-2" value="b" />);

    expect(fetchSpy).toHaveBeenCalledWith("ws-1", "proj-2");
    expect(container.querySelector(".animate-pulse")).toBeTruthy();

    // proj-1 resolves late; must NOT clear proj-2's loader.
    await act(async () => {
      proj1Deferred.resolve([makeState({ id: "a", project_id: "proj-1", name: "Done", default_state_key: "done" })]);
      await proj1Deferred.promise;
    });
    expect(container.querySelector(".animate-pulse")).toBeTruthy();

    // proj-2 resolves -> loader ends and displays proj-2's localized state.
    await act(async () => {
      proj2Deferred.resolve([
        makeState({ id: "b", project_id: "proj-2", name: "Todo", group: "unstarted", default_state_key: "todo" }),
      ]);
      await proj2Deferred.promise;
    });

    await waitFor(() => {
      expect(screen.getByText("未开始")).toBeTruthy();
    });
    expect(container.querySelector(".animate-pulse")).toBeNull();
  });
});

describe("StateForm read-only default_state_key stripping", () => {
  beforeAll(async () => {
    await initPromise;
  });

  beforeEach(async () => {
    await setLanguage("zh-CN");
  });

  afterEach(async () => {
    await setLanguage("en");
  });

  it("omits read-only default_state_key when renaming a default state via StateForm", async () => {
    const user = userEvent.setup();
    const submittedPayloads: Array<Partial<IState>> = [];
    const onSubmit = vi.fn(async (formData: Partial<IState>) => {
      submittedPayloads.push(formData);
      return { status: "success" };
    });

    const doneState = makeState({ id: "state-done", name: "Done", default_state_key: "done" });

    render(
      <StateForm data={doneState} onSubmit={onSubmit} onCancel={vi.fn()} buttonDisabled={false} buttonTitle="更新" />
    );

    const nameInput = await screen.findByDisplayValue("Done");
    await user.clear(nameInput);
    await user.type(nameInput, "已归档");
    await user.click(screen.getByRole("button", { name: "更新" }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    expect(submittedPayloads[0]?.name).toBe("已归档");
    expect(Object.prototype.hasOwnProperty.call(submittedPayloads[0], "default_state_key")).toBe(false);
  });
});

describe("Web StateSelect and IntakeStateSelect live locale switching with useInfiniteOptions cache", () => {
  const systemDone = makeState({
    id: "sys-done",
    name: "Done",
    group: "completed",
    default_state_key: "done",
  });
  const systemTodo = makeState({
    id: "sys-todo",
    name: "Todo",
    group: "unstarted",
    default_state_key: "todo",
  });
  const customDone = makeState({
    id: "custom-done",
    name: "Done",
    group: "completed",
    default_state_key: null,
  });

  function seedProjectStates(states: IState[], projectId = "proj-1") {
    for (const state of states) {
      activeMockStore.stateMap[state.id] = state;
    }
    activeMockStore.projectStateIdsMap[projectId] = states.map((s) => s.id);
  }

  beforeAll(async () => {
    await initPromise;
  });

  afterEach(async () => {
    await setLanguage("en");
  });

  it("updates open StateSelect menu rows, selected trigger, and placeholder when switching zh-CN -> en without closing or refetching", async () => {
    await setLanguage("zh-CN");
    const user = userEvent.setup();
    const fetchSpy = vi.fn(async () => [systemDone, systemTodo, customDone]);
    const onChange = vi.fn();

    activeMockStore = createProjectStateStore(fetchSpy);
    seedProjectStates([systemDone, systemTodo, customDone]);

    render(
      <StateSelect projectId="proj-1" value="sys-done" onChange={onChange} variant="pill-md" testId="state-btn" />
    );

    const trigger = screen.getByTestId("state-btn");
    expect(trigger.textContent).toContain("已完成");

    // Open dropdown in zh-CN: list should show 已完成, 未开始, Done
    await user.click(trigger);
    await waitFor(() => {
      const options = screen.getAllByRole("option");
      expect(options.map((el) => el.textContent)).toEqual(["已完成", "未开始", "Done"]);
    });
    expect(screen.getByPlaceholderText("搜索状态...")).toBeTruthy();

    // Switch to en while keeping popup open
    await act(async () => {
      await setLanguage("en");
    });

    await waitFor(() => {
      expect(screen.getByTestId("state-btn").textContent).toContain("Done");
      expect(screen.getByPlaceholderText("Search states...")).toBeTruthy();
      const options = screen.getAllByRole("option");
      expect(options.map((el) => el.textContent)).toEqual(["Done", "Todo", "Done"]);
    });
    expect(screen.queryByText("已完成")).toBeNull();
    expect(screen.queryByText("未开始")).toBeNull();
    // Zero extra server fetches on locale switch
    expect(fetchSpy).toHaveBeenCalledTimes(0);

    // Selecting an option still emits the raw state id
    await user.click(screen.getByRole("option", { name: "Todo" }));
    expect(onChange).toHaveBeenCalledWith("sys-todo");
  });

  it("preserves search query and updates filtered results on en -> zh-CN -> en round-trip without closing or refetching", async () => {
    await setLanguage("en");
    const user = userEvent.setup();
    const fetchSpy = vi.fn(async () => [systemDone, systemTodo, customDone]);

    activeMockStore = createProjectStateStore(fetchSpy);
    seedProjectStates([systemDone, systemTodo, customDone]);

    render(<StateSelect projectId="proj-1" value="sys-done" onChange={vi.fn()} variant="pill-md" testId="state-btn" />);

    await user.click(screen.getByTestId("state-btn"));
    await waitFor(() => {
      expect(screen.getAllByRole("option").map((el) => el.textContent)).toEqual(["Done", "Todo", "Done"]);
    });

    // Search "Done" in English -> should match system Done + custom Done
    const searchInput = screen.getByPlaceholderText("Search states...") as HTMLInputElement;
    await user.type(searchInput, "Done");

    await waitFor(() => {
      expect(screen.getAllByRole("option").map((el) => el.textContent)).toEqual(["Done", "Done"]);
    });

    // Switch to zh-CN while keeping popup open and query intact
    await act(async () => {
      await setLanguage("zh-CN");
    });

    await waitFor(() => {
      expect(screen.getByTestId("state-btn").textContent).toContain("已完成");
      expect(screen.getAllByRole("option").map((el) => el.textContent)).toEqual(["已完成", "Done"]);
    });
    expect((screen.getByPlaceholderText("搜索状态...") as HTMLInputElement).value).toBe("Done");

    // Round-trip back to en while still open
    await act(async () => {
      await setLanguage("en");
    });

    await waitFor(() => {
      expect(screen.getByTestId("state-btn").textContent).toContain("Done");
      expect(screen.getAllByRole("option").map((el) => el.textContent)).toEqual(["Done", "Done"]);
    });
    expect((screen.getByPlaceholderText("Search states...") as HTMLInputElement).value).toBe("Done");
    expect(fetchSpy).toHaveBeenCalledTimes(0);
  });

  it("prevents a late getValues response started in zh-CN from overwriting en labels after locale switch", async () => {
    await setLanguage("zh-CN");
    const user = userEvent.setup();
    const deferred = createDeferred<IState[]>();
    const fetchSpy = vi.fn(async (_ws: string, projectId: string) => {
      const states = await deferred.promise;
      seedProjectStates(states, projectId);
      return states;
    });

    activeMockStore = createProjectStateStore(fetchSpy);

    render(<StateSelect projectId="proj-1" value="sys-done" onChange={vi.fn()} variant="pill-md" testId="state-btn" />);

    // Open menu while project states are not yet loaded -> triggers fetchProjectStates in zh-CN
    await user.click(screen.getByTestId("state-btn"));
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Switch to en BEFORE the in-flight fetch resolves
    await act(async () => {
      await setLanguage("en");
    });

    // Late response resolves after locale has switched to en
    await act(async () => {
      deferred.resolve([systemDone, systemTodo, customDone]);
      await deferred.promise;
    });

    await waitFor(() => {
      expect(screen.getAllByRole("option").map((el) => el.textContent)).toEqual(["Done", "Todo", "Done"]);
    });
    expect(screen.queryByText("已完成")).toBeNull();
    expect(screen.queryByText("未开始")).toBeNull();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Switching back to zh-CN updates the cached options immediately without refetching
    await act(async () => {
      await setLanguage("zh-CN");
    });

    await waitFor(() => {
      expect(screen.getAllByRole("option").map((el) => el.textContent)).toEqual(["已完成", "未开始", "Done"]);
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("updates open IntakeStateSelect trigger and menu across zh-CN <-> en round-trip and late response without extra fetches", async () => {
    await setLanguage("zh-CN");
    const user = userEvent.setup();
    const deferred = createDeferred<IIntakeState>();
    const systemTriage = makeIntakeState({ id: "intake-triage", name: "Triage", default_state_key: "triage" });

    const fetchIntakeSpy = vi.fn(async (_ws: string, projectId: string) => {
      const state = await deferred.promise;
      activeMockStore.intakeStateMap[state.id] = state;
      activeMockStore.projectIntakeStateIdMap[projectId] = state.id;
      return state;
    });

    activeMockStore = createProjectStateStore(
      vi.fn(async () => []),
      fetchIntakeSpy
    );

    const { rerender } = render(
      <IntakeStateSelect workspaceSlug="ws-1" projectId="proj-1" value="intake-triage" onChange={vi.fn()} />
    );

    // Open intake select while unloaded -> fetch starts in zh-CN
    await user.click(screen.getByRole("button"));
    expect(fetchIntakeSpy).toHaveBeenCalledTimes(1);

    // Switch to en while fetch is in flight, then resolve late
    await act(async () => {
      await setLanguage("en");
    });
    await act(async () => {
      deferred.resolve(systemTriage);
      await deferred.promise;
    });

    await waitFor(() => {
      expect(screen.getByRole("option", { name: "Triage" })).toBeTruthy();
    });
    expect(screen.queryByRole("option", { name: "待分流" })).toBeNull();

    // Switch to zh-CN while menu stays open
    await act(async () => {
      await setLanguage("zh-CN");
    });
    await waitFor(() => {
      expect(screen.getByRole("option", { name: "待分流" })).toBeTruthy();
    });

    // Switch back to en while menu stays open
    await act(async () => {
      await setLanguage("en");
    });
    await waitFor(() => {
      expect(screen.getByRole("option", { name: "Triage" })).toBeTruthy();
    });
    expect(fetchIntakeSpy).toHaveBeenCalledTimes(1);

    // Custom same-name intake state without default_state_key keeps raw "Triage" in zh-CN
    const customTriage = makeIntakeState({ id: "intake-custom", name: "Triage", default_state_key: null });
    activeMockStore.intakeStateMap[customTriage.id] = customTriage;
    activeMockStore.projectIntakeStateIdMap["proj-custom"] = customTriage.id;

    await act(async () => {
      await setLanguage("zh-CN");
    });
    rerender(
      <IntakeStateSelect workspaceSlug="ws-1" projectId="proj-custom" value="intake-custom" onChange={vi.fn()} />
    );
    expect(screen.getByRole("combobox").textContent).toContain("Triage");
  });
});
