/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { autorun, runInAction } from "mobx";
import { i18nInstance, initPromise, setLanguage } from "@plane/i18n";
import type { IIntakeState, IState } from "@plane/types";
import type { RootStore } from "@/store/root.store";
import { StateStore } from "@/store/state.store";
import { getLocalizedActivityStateValue } from "./activity";

function makeState(overrides: Partial<IState> = {}): IState {
  return {
    id: "state-todo",
    name: "Todo",
    color: "#60646C",
    group: "unstarted",
    default: false,
    description: "",
    sequence: 25000,
    order: 0,
    project_id: "proj-1",
    workspace_id: "ws-1",
    default_state_key: "todo",
    ...overrides,
  };
}

function makeIntakeState(overrides: Partial<IIntakeState> = {}): IIntakeState {
  return {
    id: "state-triage",
    name: "Triage",
    color: "#60646C",
    group: "triage",
    default: false,
    description: "",
    sequence: 10000,
    project_id: "proj-1",
    workspace_id: "ws-1",
    default_state_key: "triage",
    ...overrides,
  };
}

function createStateStore(initialStates: IState[] = [], initialIntakeStates: IIntakeState[] = []) {
  const store = new StateStore({ router: { workspaceSlug: "ws", projectId: "proj-1" } } as unknown as RootStore);
  runInAction(() => {
    for (const state of initialStates) {
      store.stateMap[state.id] = { ...state };
    }
    for (const intakeState of initialIntakeStates) {
      store.intakeStateMap[intakeState.id] = { ...intakeState };
    }
  });
  return store;
}

describe("getLocalizedActivityStateValue (activity stream & workspace notifications)", () => {
  beforeEach(async () => {
    await initPromise;
    await setLanguage("zh-CN");
  });

  it("localizes trusted default state when field, project, stateId, and exact snapshot name match, and reacts to language switches", async () => {
    const store = createStateStore(
      [
        makeState({ id: "state-todo", name: "Todo", default_state_key: "todo" }),
        makeState({ id: "state-done", name: "Done", group: "completed", default_state_key: "done" }),
      ],
      [makeIntakeState()]
    );
    const getStateById = (stateId: string) => store.getStateById(stateId) ?? store.getIntakeStateById(stateId);
    const t = i18nInstance.t.bind(i18nInstance);

    assert.equal(
      getLocalizedActivityStateValue({
        field: "state",
        projectId: "proj-1",
        stateId: "state-todo",
        rawValue: "Todo",
        getStateById,
        t,
      }),
      "未开始"
    );

    assert.equal(
      getLocalizedActivityStateValue({
        field: "state",
        projectId: "proj-1",
        stateId: "state-done",
        rawValue: "Done",
        getStateById,
        t,
      }),
      "已完成"
    );

    assert.equal(
      getLocalizedActivityStateValue({
        field: "state",
        projectId: "proj-1",
        stateId: "state-triage",
        rawValue: "Triage",
        getStateById,
        t,
      }),
      "待分流"
    );

    await setLanguage("en");
    assert.equal(
      getLocalizedActivityStateValue({
        field: "state",
        projectId: "proj-1",
        stateId: "state-todo",
        rawValue: "Todo",
        getStateById,
        t,
      }),
      "Todo"
    );
    assert.equal(
      getLocalizedActivityStateValue({
        field: "state",
        projectId: "proj-1",
        stateId: "state-triage",
        rawValue: "Triage",
        getStateById,
        t,
      }),
      "Triage"
    );
  });

  it("reacts to MobX StateStore cache loading, renaming, and deletion without triggering any fetch requests", () => {
    const store = createStateStore();
    let fetchCalls = 0;
    store.stateService.getStates = async () => {
      fetchCalls += 1;
      return [];
    };
    store.stateService.getWorkspaceStates = async () => {
      fetchCalls += 1;
      return [];
    };
    store.stateService.getIntakeState = async () => {
      fetchCalls += 1;
      return makeIntakeState();
    };

    const getStateById = (stateId: string) => store.getStateById(stateId) ?? store.getIntakeStateById(stateId);
    const t = i18nInstance.t.bind(i18nInstance);

    const observed: Array<string | undefined> = [];
    const dispose = autorun(() => {
      observed.push(
        getLocalizedActivityStateValue({
          field: "state",
          projectId: "proj-1",
          stateId: "state-done",
          rawValue: "Done",
          getStateById,
          t,
        })
      );
    });

    try {
      // Cache not loaded yet -> preserves historical text and performs zero fetches
      assert.deepEqual(observed, ["Done"]);
      assert.equal(fetchCalls, 0);

      // Cache loads default state -> immediately updates to localized Chinese label
      runInAction(() => {
        store.stateMap["state-done"] = makeState({
          id: "state-done",
          name: "Done",
          group: "completed",
          default_state_key: "done",
        });
      });
      assert.deepEqual(observed, ["Done", "已完成"]);

      // State is renamed -> immediately falls back to original historical snapshot text
      runInAction(() => {
        store.stateMap["state-done"] = makeState({
          id: "state-done",
          name: "Shipped",
          group: "completed",
          default_state_key: null,
        });
      });
      assert.deepEqual(observed, ["Done", "已完成", "Done"]);

      // Restore default then delete state -> falls back to original historical text
      runInAction(() => {
        store.stateMap["state-done"] = makeState({
          id: "state-done",
          name: "Done",
          group: "completed",
          default_state_key: "done",
        });
      });
      runInAction(() => {
        delete store.stateMap["state-done"];
      });
      assert.deepEqual(observed, ["Done", "已完成", "Done", "已完成", "Done"]);
      assert.equal(fetchCalls, 0);
    } finally {
      dispose();
    }
  });

  it("preserves raw historical text for renamed states, missing/invalid default_state_key, cross-project IDs, missing IDs, and non-state fields", () => {
    const store = createStateStore([
      makeState({ id: "state-renamed-stale-key", name: "Shipped", default_state_key: "done" }),
      makeState({ id: "state-custom", name: "Todo", default_state_key: null }),
      makeState({ id: "state-legacy", name: "Todo", default_state_key: undefined }),
      makeState({ id: "state-invalid-key", name: "Todo", default_state_key: "unknown" as IState["default_state_key"] }),
      makeState({ id: "state-other-project", name: "Todo", project_id: "proj-2", default_state_key: "todo" }),
      makeState({ id: "state-valid", name: "Done", group: "completed", default_state_key: "done" }),
    ]);
    const getStateById = (stateId: string) => store.getStateById(stateId) ?? store.getIntakeStateById(stateId);
    const t = i18nInstance.t.bind(i18nInstance);

    // Snapshot name differs from cached state.name (strict === check)
    assert.equal(
      getLocalizedActivityStateValue({
        field: "state",
        projectId: "proj-1",
        stateId: "state-renamed-stale-key",
        rawValue: "Done",
        getStateById,
        t,
      }),
      "Done"
    );

    // Missing or null default_state_key (custom/legacy same-name state)
    assert.equal(
      getLocalizedActivityStateValue({
        field: "state",
        projectId: "proj-1",
        stateId: "state-custom",
        rawValue: "Todo",
        getStateById,
        t,
      }),
      "Todo"
    );
    assert.equal(
      getLocalizedActivityStateValue({
        field: "state",
        projectId: "proj-1",
        stateId: "state-legacy",
        rawValue: "Todo",
        getStateById,
        t,
      }),
      "Todo"
    );

    // Unknown default_state_key
    assert.equal(
      getLocalizedActivityStateValue({
        field: "state",
        projectId: "proj-1",
        stateId: "state-invalid-key",
        rawValue: "Todo",
        getStateById,
        t,
      }),
      "Todo"
    );

    // Cross-project state ID must never match
    assert.equal(
      getLocalizedActivityStateValue({
        field: "state",
        projectId: "proj-1",
        stateId: "state-other-project",
        rawValue: "Todo",
        getStateById,
        t,
      }),
      "Todo"
    );

    // Unknown/deleted state ID or missing identifiers
    assert.equal(
      getLocalizedActivityStateValue({
        field: "state",
        projectId: "proj-1",
        stateId: "state-deleted",
        rawValue: "Done",
        getStateById,
        t,
      }),
      "Done"
    );
    assert.equal(
      getLocalizedActivityStateValue({
        field: "state",
        projectId: "proj-1",
        stateId: null,
        rawValue: "Done",
        getStateById,
        t,
      }),
      "Done"
    );
    assert.equal(
      getLocalizedActivityStateValue({
        field: "state",
        projectId: "",
        stateId: "state-valid",
        rawValue: "Done",
        getStateById,
        t,
      }),
      "Done"
    );

    // Non-state fields must never be localized as states
    assert.equal(
      getLocalizedActivityStateValue({
        field: "name",
        projectId: "proj-1",
        stateId: "state-valid",
        rawValue: "Done",
        getStateById,
        t,
      }),
      "Done"
    );
    assert.equal(
      getLocalizedActivityStateValue({
        field: "labels",
        projectId: "proj-1",
        stateId: "state-valid",
        rawValue: "Done",
        getStateById,
        t,
      }),
      "Done"
    );

    // Empty / undefined values preserved safely
    assert.equal(
      getLocalizedActivityStateValue({
        field: "state",
        projectId: "proj-1",
        stateId: "state-valid",
        rawValue: "",
        getStateById,
        t,
      }),
      ""
    );
    assert.equal(
      getLocalizedActivityStateValue({
        field: "state",
        projectId: "proj-1",
        stateId: "state-valid",
        rawValue: undefined,
        getStateById,
        t,
      }),
      undefined
    );
  });
});
