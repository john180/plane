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
import type { IState } from "@plane/types";

type TMockProjectStateStore = {
  stateMap: Record<string, IState>;
  projectStateIdsMap: Record<string, string[] | undefined>;
  getStateById: (stateId: string | null | undefined) => IState | undefined;
  getProjectStateIds: (projectId: string | null | undefined) => string[] | undefined;
  fetchProjectStates: (workspaceSlug: string, projectId: string) => Promise<IState[]>;
};

let activeMockStore: TMockProjectStateStore;

vi.mock("@/hooks/store/use-project-state", () => ({
  useProjectState: () => activeMockStore,
}));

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

function createProjectStateStore(
  fetchImpl: (workspaceSlug: string, projectId: string) => Promise<IState[]>
): TMockProjectStateStore {
  const stateMap: Record<string, IState> = {};
  const projectStateIdsMap: Record<string, string[] | undefined> = {};
  return {
    stateMap,
    projectStateIdsMap,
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
