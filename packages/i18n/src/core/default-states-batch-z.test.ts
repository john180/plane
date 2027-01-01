/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { afterEach, beforeAll, describe, expect, it } from "vitest";
import enDefaultStates from "../locales/en/default-states.json";
import zhCNDefaultStates from "../locales/zh-CN/default-states.json";
import { NAMESPACES } from "../constants/namespaces";
import {
  DEFAULT_STATE_TRANSLATION_KEYS,
  getLocalizedStateName,
  getStateSearchText,
  i18nInstance,
  initPromise,
  matchesStateSearchQuery,
  setLanguage,
} from "../index";
import type { TDefaultStateKey } from "../index";

const SYSTEM_DEFAULT_STATES: Array<{
  id: string;
  name: string;
  group: string;
  color: string;
  sequence: number;
  default: boolean;
  default_state_key: TDefaultStateKey;
  en: string;
  zhCN: string;
}> = [
  {
    id: "state-backlog",
    name: "Backlog",
    group: "backlog",
    color: "#60646C",
    sequence: 15000,
    default: true,
    default_state_key: "backlog",
    en: "Backlog",
    zhCN: "待办",
  },
  {
    id: "state-todo",
    name: "Todo",
    group: "unstarted",
    color: "#60646C",
    sequence: 25000,
    default: false,
    default_state_key: "todo",
    en: "Todo",
    zhCN: "未开始",
  },
  {
    id: "state-in-progress",
    name: "In Progress",
    group: "started",
    color: "#F59E0B",
    sequence: 35000,
    default: false,
    default_state_key: "in_progress",
    en: "In Progress",
    zhCN: "进行中",
  },
  {
    id: "state-done",
    name: "Done",
    group: "completed",
    color: "#46A758",
    sequence: 45000,
    default: false,
    default_state_key: "done",
    en: "Done",
    zhCN: "已完成",
  },
  {
    id: "state-cancelled",
    name: "Cancelled",
    group: "cancelled",
    color: "#9AA4BC",
    sequence: 55000,
    default: false,
    default_state_key: "cancelled",
    en: "Cancelled",
    zhCN: "已取消",
  },
  {
    id: "state-triage",
    name: "Triage",
    group: "triage",
    color: "#4E5355",
    sequence: 65000,
    default: false,
    default_state_key: "triage",
    en: "Triage",
    zhCN: "待分流",
  },
];

describe("default states batch Z localization and custom name protection", () => {
  beforeAll(async () => {
    await initPromise;
  });

  afterEach(async () => {
    await setLanguage("en");
  });

  it("registers the default-states namespace with distinct bilingual labels in en and zh-CN", () => {
    expect(NAMESPACES).toContain("default-states");
    expect(Object.keys(enDefaultStates.default_states).toSorted()).toEqual(
      Object.keys(zhCNDefaultStates.default_states).toSorted()
    );
    expect(Object.keys(DEFAULT_STATE_TRANSLATION_KEYS).toSorted()).toEqual(
      Object.keys(enDefaultStates.default_states).toSorted()
    );

    // Ensure every zh-CN default state name is distinct so states remain distinguishable in selectors/boards
    const zhLabels = Object.values(zhCNDefaultStates.default_states);
    expect(new Set(zhLabels).size).toBe(zhLabels.length);
  });

  it("renders system default states in en and zh-CN and updates immediately on language switch", async () => {
    const t = i18nInstance.t.bind(i18nInstance);

    await setLanguage("zh-CN");
    for (const state of SYSTEM_DEFAULT_STATES) {
      expect(getLocalizedStateName(t, state)).toBe(state.zhCN);
    }

    await setLanguage("en");
    for (const state of SYSTEM_DEFAULT_STATES) {
      expect(getLocalizedStateName(t, state)).toBe(state.en);
    }

    await setLanguage("zh-CN");
    for (const state of SYSTEM_DEFAULT_STATES) {
      expect(getLocalizedStateName(t, state)).toBe(state.zhCN);
    }
  });

  it("never translates user-created same-name, renamed, imported, or legacy states lacking default_state_key", async () => {
    await setLanguage("zh-CN");
    const t = i18nInstance.t.bind(i18nInstance);

    const protectedStates = [
      { id: "u-1", name: "Backlog", group: "backlog", default: true, default_state_key: null },
      { id: "u-2", name: "Todo", group: "unstarted", default: false, default_state_key: undefined },
      { id: "u-3", name: "In Progress", group: "started", default: false },
      { id: "u-4", name: "Done", group: "completed", default: false, default_state_key: null },
      { id: "u-5", name: "Cancelled", group: "cancelled", default: false, default_state_key: null },
      { id: "u-6", name: "Triage", group: "backlog", default: false, default_state_key: null },
      { id: "u-7", name: "Ready for QA", group: "unstarted", default: false, default_state_key: null },
      { id: "u-8", name: "Triage-ab12c", group: "triage", default: false, default_state_key: null },
    ];

    for (const state of protectedStates) {
      expect(getLocalizedStateName(t, state)).toBe(state.name);
    }
  });

  it("safely falls back to stored name for unknown, empty, or prototype default_state_key values", async () => {
    await setLanguage("zh-CN");
    const t = i18nInstance.t.bind(i18nInstance);

    expect(getLocalizedStateName(t, { name: "Todo", default_state_key: "" })).toBe("Todo");
    expect(getLocalizedStateName(t, { name: "Todo", default_state_key: "unknown_key" })).toBe("Todo");
    expect(getLocalizedStateName(t, { name: "Todo", default_state_key: "toString" })).toBe("Todo");
    expect(getLocalizedStateName(t, { name: "Todo", default_state_key: "constructor" })).toBe("Todo");
    expect(getLocalizedStateName(t, { name: "Todo", default_state_key: "__proto__" })).toBe("Todo");
    expect(getLocalizedStateName(t, null)).toBe("");
    expect(getLocalizedStateName(t, undefined)).toBe("");
  });

  it("does not mutate the state object (preserves stored name, id, color, sequence)", async () => {
    await setLanguage("zh-CN");
    const t = i18nInstance.t.bind(i18nInstance);
    const state = Object.freeze({
      id: "state-todo",
      name: "Todo",
      color: "#60646C",
      sequence: 25000,
      group: "unstarted",
      default_state_key: "todo" as const,
    });

    expect(getLocalizedStateName(t, state)).toBe("未开始");
    expect(state.name).toBe("Todo");
    expect(state.id).toBe("state-todo");
    expect(state.color).toBe("#60646C");
    expect(state.sequence).toBe(25000);
  });

  it("matches search queries against both original English name and localized zh-CN name", async () => {
    await setLanguage("zh-CN");
    const t = i18nInstance.t.bind(i18nInstance);

    const systemTodo = { name: "Todo", default_state_key: "todo" as const };
    const customTodo = { name: "Todo", default_state_key: null };

    // System default state matches both localized zh-CN and original English
    expect(matchesStateSearchQuery(t, systemTodo, "未开始")).toBe(true);
    expect(matchesStateSearchQuery(t, systemTodo, "todo")).toBe(true);
    expect(matchesStateSearchQuery(t, systemTodo, "TODO")).toBe(true);
    expect(matchesStateSearchQuery(t, systemTodo, "已完成")).toBe(false);

    // Custom same-name state matches only its actual stored name, NOT the Chinese translation
    expect(matchesStateSearchQuery(t, customTodo, "todo")).toBe(true);
    expect(matchesStateSearchQuery(t, customTodo, "未开始")).toBe(false);

    // Empty query matches all
    expect(matchesStateSearchQuery(t, systemTodo, "")).toBe(true);
    expect(matchesStateSearchQuery(t, customTodo, "   ")).toBe(true);
  });

  it("builds bilingual searchText for system default states without aliasing custom states", async () => {
    await setLanguage("zh-CN");
    const t = i18nInstance.t.bind(i18nInstance);

    const systemTodo = { name: "Todo", default_state_key: "todo" as const };
    const customTodo = { name: "Todo", default_state_key: null };

    expect(getStateSearchText(t, systemTodo)).toBe("未开始 Todo");
    expect(getStateSearchText(t, customTodo)).toBe("Todo");
    expect(getStateSearchText(t, null)).toBe("");

    await setLanguage("en");
    expect(getStateSearchText(t, systemTodo)).toBe("Todo");
  });
});
