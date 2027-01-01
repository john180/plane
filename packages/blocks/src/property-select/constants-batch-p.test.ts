/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { afterEach, describe, expect, it } from "vitest";
import {
  CALENDAR_LAYOUTS,
  DAYS_LIST,
  DURATION_FILTER_OPTIONS,
  ESTIMATE_SYSTEMS,
  FILTERED_ISSUES_TABS_LIST,
  ISSUE_PRIORITIES,
  MONTHS_LIST,
  SPACE_PASSWORD_CRITERIA,
  START_OF_THE_WEEK_OPTIONS,
  STATE_GROUPS,
  UNFILTERED_ISSUES_TABS_LIST,
} from "@plane/constants";
import { i18nInstance, initPromise, setLanguage } from "@plane/i18n";
import { COLLECTION_OPERATOR, EQUALITY_OPERATOR, EStartOfTheWeek } from "@plane/types";
import { getPriorityMultiSelectConfig, getStateGroupMultiSelectConfig } from "@plane/utils";

describe("Batch P shared constants & work-item-filters integration", () => {
  afterEach(async () => {
    await initPromise;
    await setLanguage("en");
  });

  it("localizes work-item-filters priority and state group options in en and zh-CN while preserving raw keys", async () => {
    await initPromise;

    const assertLocale = async (
      lng: "en" | "zh-CN",
      expectedPriorities: readonly string[],
      expectedStateGroups: readonly string[]
    ) => {
      await setLanguage(lng);

      const priorityOperatorConfig = getPriorityMultiSelectConfig(
        {
          label: i18nInstance.t("common.priority"),
          isEnabled: true,
          allowedOperators: new Set([COLLECTION_OPERATOR.IN]),
          filterIcon: () => null,
          getOptionIcon: () => null,
          getOptionLabel: (priority) => i18nInstance.t(`work_item_activity.priority.${priority}`),
        },
        EQUALITY_OPERATOR.EXACT
      );
      expect(priorityOperatorConfig.type).toBe("multi_select");
      if (priorityOperatorConfig.type === "multi_select") {
        const rawOptions =
          typeof priorityOperatorConfig.getOptions === "function"
            ? await priorityOperatorConfig.getOptions()
            : priorityOperatorConfig.getOptions;
        expect(rawOptions.map((o) => o.value)).toEqual(["urgent", "high", "medium", "low", "none"]);
        expect(rawOptions.map((o) => o.label)).toEqual([...expectedPriorities]);
      }

      const stateGroupOperatorConfig = getStateGroupMultiSelectConfig(
        {
          label: i18nInstance.t("common.state_group"),
          isEnabled: true,
          allowedOperators: new Set([COLLECTION_OPERATOR.IN]),
          filterIcon: () => null,
          getOptionIcon: () => null,
          getOptionLabel: (group) => i18nInstance.t(`workspace_projects.state.${group}`),
        },
        EQUALITY_OPERATOR.EXACT
      );
      expect(stateGroupOperatorConfig.type).toBe("multi_select");
      if (stateGroupOperatorConfig.type === "multi_select") {
        const rawOptions =
          typeof stateGroupOperatorConfig.getOptions === "function"
            ? await stateGroupOperatorConfig.getOptions()
            : stateGroupOperatorConfig.getOptions;
        expect(rawOptions.map((o) => o.value)).toEqual(["backlog", "unstarted", "started", "completed", "cancelled"]);
        expect(rawOptions.map((o) => o.label)).toEqual([...expectedStateGroups]);
      }
    };

    await assertLocale(
      "en",
      ["Urgent", "High", "Medium", "Low", "None"],
      ["Backlog", "Unstarted", "Started", "Completed", "Cancelled"]
    );
    await assertLocale("zh-CN", ["紧急", "高", "中", "低", "无"], ["待办", "未开始", "进行中", "已完成", "已取消"]);
  });

  it("verifies all 7 migrated constant files resolve in en/zh-CN and preserve storage/API semantics", async () => {
    await initPromise;
    await setLanguage("zh-CN");
    const tEn = (key: string) => i18nInstance.t(key, { lng: "en" });
    const tZh = (key: string) => i18nInstance.t(key, { lng: "zh-CN" });

    expect(ISSUE_PRIORITIES.map((p) => p.key)).toEqual(["urgent", "high", "medium", "low", "none"]);
    expect(ISSUE_PRIORITIES.map((p) => tEn(p.i18n_title))).toEqual(["Urgent", "High", "Medium", "Low", "None"]);
    expect(ISSUE_PRIORITIES.map((p) => tZh(p.i18n_title))).toEqual(["紧急", "高", "中", "低", "无"]);

    expect(Object.keys(MONTHS_LIST)).toHaveLength(12);
    for (const month of Object.values(MONTHS_LIST)) {
      expect(tEn(month.i18n_title)).not.toBe(month.i18n_title);
      expect(tZh(month.i18n_title)).not.toBe(month.i18n_title);
      expect(tEn(month.i18n_short_title)).not.toBe(month.i18n_short_title);
      expect(tZh(month.i18n_short_title)).not.toBe(month.i18n_short_title);
    }

    expect(Object.values(DAYS_LIST).map((d) => d.value)).toEqual([
      EStartOfTheWeek.SUNDAY,
      EStartOfTheWeek.MONDAY,
      EStartOfTheWeek.TUESDAY,
      EStartOfTheWeek.WEDNESDAY,
      EStartOfTheWeek.THURSDAY,
      EStartOfTheWeek.FRIDAY,
      EStartOfTheWeek.SATURDAY,
    ]);
    expect(START_OF_THE_WEEK_OPTIONS.map((d) => d.value)).toEqual(Object.values(DAYS_LIST).map((d) => d.value));

    for (const layout of Object.values(CALENDAR_LAYOUTS)) {
      expect(tEn(layout.i18n_title)).not.toBe(layout.i18n_title);
      expect(tZh(layout.i18n_title)).not.toBe(layout.i18n_title);
    }

    for (const list of [DURATION_FILTER_OPTIONS, FILTERED_ISSUES_TABS_LIST, UNFILTERED_ISSUES_TABS_LIST]) {
      for (const item of list) {
        expect(tEn(item.i18n_label)).not.toBe(item.i18n_label);
        expect(tZh(item.i18n_label)).not.toBe(item.i18n_label);
      }
    }

    expect(ESTIMATE_SYSTEMS.points.name).toBe("Points");
    expect(ESTIMATE_SYSTEMS.categories.name).toBe("Categories");
    expect(ESTIMATE_SYSTEMS.time.name).toBe("Time");
    expect(ESTIMATE_SYSTEMS.categories.templates.easy_to_hard.values.map((v) => v.value)).toEqual([
      "Easy",
      "Medium",
      "Hard",
      "Very Hard",
    ]);
    for (const system of Object.values(ESTIMATE_SYSTEMS)) {
      for (const template of Object.values(system.templates)) {
        expect(tEn(template.i18n_title)).not.toBe(template.i18n_title);
        expect(tZh(template.i18n_title)).not.toBe(template.i18n_title);
      }
    }

    expect(STATE_GROUPS.backlog.defaultStateName).toBe("Backlog");
    expect(STATE_GROUPS.unstarted.defaultStateName).toBe("Todo");
    expect(STATE_GROUPS.started.defaultStateName).toBe("In Progress");
    expect(STATE_GROUPS.completed.defaultStateName).toBe("Done");
    expect(STATE_GROUPS.cancelled.defaultStateName).toBe("Cancelled");

    expect(SPACE_PASSWORD_CRITERIA).toHaveLength(1);
    expect(tEn(SPACE_PASSWORD_CRITERIA[0].i18n_label)).toBe("Min 8 characters");
    expect(tZh(SPACE_PASSWORD_CRITERIA[0].i18n_label)).toBe("至少 8 个字符");
    expect(SPACE_PASSWORD_CRITERIA[0].isCriteriaValid("1234567")).toBe(false);
    expect(SPACE_PASSWORD_CRITERIA[0].isCriteriaValid("12345678")).toBe(true);
  });
});
