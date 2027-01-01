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
import { getNotificationContentDetails } from "./content.helper";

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

describe("NotificationContent state localization (getNotificationContentDetails)", () => {
  beforeEach(async () => {
    await initPromise;
    await setLanguage("zh-CN");
  });

  it("localizes trusted default state and intake state in notifications and reacts to language switches", async () => {
    const store = createStateStore(
      [makeState({ id: "state-todo", name: "Todo", default_state_key: "todo" })],
      [makeIntakeState()]
    );
    const getStateById = (stateId: string) => store.getStateById(stateId) ?? store.getIntakeStateById(stateId);
    const t = i18nInstance.t.bind(i18nInstance);

    const todoDetails = getNotificationContentDetails({
      field: "state",
      newValue: "Todo",
      oldValue: "Backlog",
      verb: "updated",
      newIdentifier: "state-todo",
      oldIdentifier: "state-backlog",
      projectId: "proj-1",
      getStateById,
      t,
    });
    assert.deepEqual(todoDetails, {
      sentenceKey: "workspace_notifications.sentences.state_set",
      value: "未开始",
    });

    const triageDetails = getNotificationContentDetails({
      field: "state",
      newValue: "Triage",
      oldValue: undefined,
      verb: "updated",
      newIdentifier: "state-triage",
      projectId: "proj-1",
      getStateById,
      t,
    });
    assert.deepEqual(triageDetails, {
      sentenceKey: "workspace_notifications.sentences.state_set",
      value: "待分流",
    });

    await setLanguage("en");
    const enTodoDetails = getNotificationContentDetails({
      field: "state",
      newValue: "Todo",
      oldValue: "Backlog",
      verb: "updated",
      newIdentifier: "state-todo",
      projectId: "proj-1",
      getStateById,
      t,
    });
    assert.deepEqual(enTodoDetails, {
      sentenceKey: "workspace_notifications.sentences.state_set",
      value: "Todo",
    });
  });

  it("reacts to StateStore cache updates without fetching and falls back when state is renamed, custom, cross-project, or missing", () => {
    const store = createStateStore([
      makeState({ id: "state-custom", name: "Todo", default_state_key: null }),
      makeState({ id: "state-other-proj", name: "Done", project_id: "proj-2", default_state_key: "done" }),
    ]);
    let fetchCalls = 0;
    store.stateService.getStates = async () => {
      fetchCalls += 1;
      return [];
    };
    const getStateById = (stateId: string) => store.getStateById(stateId) ?? store.getIntakeStateById(stateId);
    const t = i18nInstance.t.bind(i18nInstance);

    const observed: Array<unknown> = [];
    const dispose = autorun(() => {
      observed.push(
        getNotificationContentDetails({
          field: "state",
          newValue: "Done",
          oldValue: "In Progress",
          verb: "updated",
          newIdentifier: "state-done",
          projectId: "proj-1",
          getStateById,
          t,
        })?.value
      );
    });

    try {
      assert.deepEqual(observed, ["Done"]);

      runInAction(() => {
        store.stateMap["state-done"] = makeState({
          id: "state-done",
          name: "Done",
          group: "completed",
          default_state_key: "done",
        });
      });
      assert.deepEqual(observed, ["Done", "已完成"]);

      runInAction(() => {
        store.stateMap["state-done"] = makeState({
          id: "state-done",
          name: "Released",
          group: "completed",
          default_state_key: null,
        });
      });
      assert.deepEqual(observed, ["Done", "已完成", "Done"]);
      assert.equal(fetchCalls, 0);
    } finally {
      dispose();
    }

    // Custom same-name state without default_state_key
    assert.equal(
      getNotificationContentDetails({
        field: "state",
        newValue: "Todo",
        oldValue: undefined,
        verb: "updated",
        newIdentifier: "state-custom",
        projectId: "proj-1",
        getStateById,
        t,
      })?.value,
      "Todo"
    );

    // Cross-project state ID
    assert.equal(
      getNotificationContentDetails({
        field: "state",
        newValue: "Done",
        oldValue: undefined,
        verb: "updated",
        newIdentifier: "state-other-proj",
        projectId: "proj-1",
        getStateById,
        t,
      })?.value,
      "Done"
    );

    // Missing newIdentifier
    assert.equal(
      getNotificationContentDetails({
        field: "state",
        newValue: "Done",
        oldValue: undefined,
        verb: "updated",
        newIdentifier: null,
        projectId: "proj-1",
        getStateById,
        t,
      })?.value,
      "Done"
    );
  });

  it("does not affect non-state notification fields", () => {
    const store = createStateStore([makeState({ id: "state-done", name: "Done", default_state_key: "done" })]);
    const getStateById = (stateId: string) => store.getStateById(stateId) ?? store.getIntakeStateById(stateId);
    const t = i18nInstance.t.bind(i18nInstance);

    // Name field keeps raw value untouched
    assert.deepEqual(
      getNotificationContentDetails({
        field: "name",
        newValue: "Done",
        oldValue: "Todo",
        verb: "updated",
        newIdentifier: "state-done",
        projectId: "proj-1",
        getStateById,
        t,
      }),
      {
        sentenceKey: "workspace_notifications.sentences.name_set",
        value: "Done",
      }
    );

    // Labels field keeps raw value untouched
    assert.equal(
      getNotificationContentDetails({
        field: "labels",
        newValue: "Done",
        oldValue: "",
        verb: "created",
        newIdentifier: "state-done",
        projectId: "proj-1",
        getStateById,
        t,
      })?.value,
      "Done"
    );
  });
});
