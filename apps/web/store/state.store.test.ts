/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { getLocalizedStateName, i18nInstance, initPromise, setLanguage } from "@plane/i18n";
import type { IState } from "@plane/types";
import { resolvePreviewCardStateDetails } from "../components/issues/preview-card/state-details.helper";
import type { RootStore } from "./root.store";
import { StateStore } from "./state.store";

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
    id: "state-done",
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

function createStore(initialStates: IState[] = []) {
  const store = new StateStore({ router: { workspaceSlug: "ws", projectId: "proj-1" } } as unknown as RootStore);
  for (const state of initialStates) {
    store.stateMap[state.id] = { ...state };
  }
  store.fetchedMap["proj-1"] = true;
  return store;
}

describe("StateStore.updateState default_state_key lifecycle", () => {
  beforeEach(async () => {
    await initPromise;
    await setLanguage("zh-CN");
  });

  it("adopts default_state_key=null on rename without masking custom name during or after update", async () => {
    const initialDone = makeState();
    const store = createStore([initialDone]);
    const t = i18nInstance.t.bind(i18nInstance);

    assert.equal(getLocalizedStateName(t, store.getStateById("state-done")), "已完成");

    const deferred = createDeferred<IState>();
    const sentPayloads: Array<Partial<IState>> = [];
    store.stateService.patchState = async (_ws, _proj, _id, data) => {
      sentPayloads.push(data);
      return deferred.promise;
    };

    const updatePromise = store.updateState("ws", "proj-1", "state-done", { name: "已归档" });

    // API write payload must stay untouched (no synthetic default_state_key or rewritten name).
    assert.deepEqual(sentPayloads, [{ name: "已归档" }]);

    // During in-flight optimistic update, custom name is already visible and not masked as "已完成".
    assert.equal(store.getStateById("state-done")?.name, "已归档");
    assert.equal(store.getStateById("state-done")?.default_state_key, null);
    assert.equal(getLocalizedStateName(t, store.getStateById("state-done")), "已归档");

    deferred.resolve(makeState({ name: "已归档", default_state_key: null }));
    const response = await updatePromise;

    assert.equal(response?.name, "已归档");
    assert.equal(response?.default_state_key, null);
    assert.equal(store.getStateById("state-done")?.name, "已归档");
    assert.equal(store.getStateById("state-done")?.default_state_key, null);
    assert.equal(getLocalizedStateName(t, store.getStateById("state-done")), "已归档");
  });

  it("clears stale default_state_key when a legacy backend response omits the field", async () => {
    const store = createStore([makeState()]);
    const t = i18nInstance.t.bind(i18nInstance);

    store.stateService.patchState = async () => {
      const { default_state_key: _omitted, ...legacyResponse } = makeState({ name: "已归档" });
      return legacyResponse;
    };

    await store.updateState("ws", "proj-1", "state-done", { name: "已归档" });

    assert.equal(store.getStateById("state-done")?.name, "已归档");
    assert.equal(store.getStateById("state-done")?.default_state_key, null);
    assert.equal(getLocalizedStateName(t, store.getStateById("state-done")), "已归档");
  });

  it("rolls back both name and default_state_key when rename fails", async () => {
    const store = createStore([makeState()]);
    const t = i18nInstance.t.bind(i18nInstance);

    store.stateService.patchState = async () => {
      throw new Error("Network error");
    };

    await assert.rejects(() => store.updateState("ws", "proj-1", "state-done", { name: "已归档" }), /Network error/);

    assert.equal(store.getStateById("state-done")?.name, "Done");
    assert.equal(store.getStateById("state-done")?.default_state_key, "done");
    assert.equal(getLocalizedStateName(t, store.getStateById("state-done")), "已完成");
  });

  it("ignores stale concurrent success and failure responses from an earlier update", async () => {
    const store = createStore([makeState()]);
    const t = i18nInstance.t.bind(i18nInstance);

    const firstReq = createDeferred<IState>();
    const secondReq = createDeferred<IState>();
    let callCount = 0;
    store.stateService.patchState = async () => {
      callCount += 1;
      return callCount === 1 ? firstReq.promise : secondReq.promise;
    };

    const p1 = store.updateState("ws", "proj-1", "state-done", { name: "临时名称" });
    const p2 = store.updateState("ws", "proj-1", "state-done", { name: "最终名称" });

    // Second request finishes first.
    secondReq.resolve(makeState({ name: "最终名称", default_state_key: null }));
    await p2;
    assert.equal(store.getStateById("state-done")?.name, "最终名称");
    assert.equal(store.getStateById("state-done")?.default_state_key, null);

    // First (stale) request resolves later with older payload; must NOT overwrite newer state.
    firstReq.resolve(makeState({ name: "临时名称", default_state_key: "done" }));
    await p1;
    assert.equal(store.getStateById("state-done")?.name, "最终名称");
    assert.equal(store.getStateById("state-done")?.default_state_key, null);
    assert.equal(getLocalizedStateName(t, store.getStateById("state-done")), "最终名称");
  });

  it("rolls back a failed second request to the confirmed first response when first already succeeded", async () => {
    const store = createStore([makeState()]);
    const firstReq = createDeferred<IState>();
    const secondReq = createDeferred<IState>();
    let callCount = 0;
    store.stateService.patchState = async () => {
      callCount += 1;
      return callCount === 1 ? firstReq.promise : secondReq.promise;
    };

    const p1 = store.updateState("ws", "proj-1", "state-done", { name: "已确认名称" });
    const p2 = store.updateState("ws", "proj-1", "state-done", { name: "失败名称" });

    // First request succeeds while second is still in flight.
    firstReq.resolve(makeState({ name: "已确认名称", default_state_key: null }));
    await p1;
    assert.equal(store.getStateById("state-done")?.name, "失败名称");

    // Second request fails: rollback should restore the server-confirmed "已确认名称", not original "Done".
    secondReq.reject(new Error("Validation failed"));
    await assert.rejects(() => p2, /Validation failed/);
    assert.equal(store.getStateById("state-done")?.name, "已确认名称");
    assert.equal(store.getStateById("state-done")?.default_state_key, null);
  });

  it("does not roll back newer state when an older concurrent request rejects later", async () => {
    const store = createStore([makeState()]);
    const firstReq = createDeferred<IState>();
    const secondReq = createDeferred<IState>();
    let callCount = 0;
    store.stateService.patchState = async () => {
      callCount += 1;
      return callCount === 1 ? firstReq.promise : secondReq.promise;
    };

    const p1 = store.updateState("ws", "proj-1", "state-done", { name: "旧请求" });
    const p2 = store.updateState("ws", "proj-1", "state-done", { name: "新请求" });

    secondReq.resolve(makeState({ name: "新请求", default_state_key: null }));
    await p2;

    firstReq.reject(new Error("Timeout"));
    await assert.rejects(() => p1, /Timeout/);

    assert.equal(store.getStateById("state-done")?.name, "新请求");
    assert.equal(store.getStateById("state-done")?.default_state_key, null);
  });
});

describe("WorkItemPreviewCard state detail resolution", () => {
  beforeEach(async () => {
    await initPromise;
    await setLanguage("zh-CN");
  });

  it("never overwrites explicit default_state_key=null or mismatched name with cached default_state_key", () => {
    const t = i18nInstance.t.bind(i18nInstance);
    const cachedDone = { name: "Done", group: "completed" as const, default_state_key: "done" as const };

    // Explicit null must win over cached default_state_key
    const explicitNull = resolvePreviewCardStateDetails(
      { id: "state-done", name: "Done", default_state_key: null },
      cachedDone
    );
    assert.equal(explicitNull?.default_state_key, null);
    assert.equal(getLocalizedStateName(t, explicitNull), "Done");

    // Different name (e.g. renamed state) with omitted default_state_key must NOT inherit cached "done"
    const renamed = resolvePreviewCardStateDetails({ id: "state-done", name: "已归档" }, cachedDone);
    assert.equal(renamed?.default_state_key, null);
    assert.equal(getLocalizedStateName(t, renamed), "已归档");

    // Different group with omitted default_state_key must NOT inherit cached "done"
    const differentGroup = resolvePreviewCardStateDetails(
      { id: "state-done", name: "Done", group: "started" },
      cachedDone
    );
    assert.equal(differentGroup?.default_state_key, null);
    assert.equal(getLocalizedStateName(t, differentGroup), "Done");

    // Same name & compatible group with omitted default_state_key safely inherits cached key
    const matching = resolvePreviewCardStateDetails({ id: "state-done", name: "Done" }, cachedDone);
    assert.equal(matching?.default_state_key, "done");
    assert.equal(getLocalizedStateName(t, matching), "已完成");

    // ID-only input (Gantt / Calendar) resolves from fallback cache
    const idOnly = resolvePreviewCardStateDetails({ id: "state-done" }, cachedDone);
    assert.equal(idOnly?.default_state_key, "done");
    assert.equal(getLocalizedStateName(t, idOnly), "已完成");
  });
});
