/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { NAMESPACES } from "../constants/namespaces";
import enDashboard from "../locales/en/dashboard.json";
import zhCnDashboard from "../locales/zh-CN/dashboard.json";
import { i18nInstance, initPromise, loadLanguageNamespace, setLanguage } from "./index";

describe("Batch P dashboard namespace & shared constants i18n keys", () => {
  beforeAll(async () => {
    await initPromise;
  });

  afterAll(async () => {
    await setLanguage("en");
  });

  it("loads only work-item-activity for zh-CN on English cold start without switching active language", async () => {
    expect(i18nInstance.language).toBe("en");
    expect(i18nInstance.hasResourceBundle("zh-CN", "work-item-activity")).toBe(false);
    expect(i18nInstance.hasResourceBundle("zh-CN", "common")).toBe(false);
    expect(i18nInstance.hasResourceBundle("zh-CN", "dashboard")).toBe(false);

    await loadLanguageNamespace("zh-CN", "work-item-activity");

    expect(i18nInstance.language).toBe("en");
    expect(i18nInstance.hasResourceBundle("zh-CN", "work-item-activity")).toBe(true);
    expect(i18nInstance.hasResourceBundle("zh-CN", "common")).toBe(false);
    expect(i18nInstance.hasResourceBundle("zh-CN", "dashboard")).toBe(false);

    const priorityPairs: Array<[string, string, string]> = [
      ["work_item_activity.priority.urgent", "Urgent", "紧急"],
      ["work_item_activity.priority.high", "High", "高"],
      ["work_item_activity.priority.medium", "Medium", "中"],
      ["work_item_activity.priority.low", "Low", "低"],
      ["work_item_activity.priority.none", "None", "无"],
    ];

    for (const [key, expectedEn, expectedZh] of priorityPairs) {
      expect(i18nInstance.t(key)).toBe(expectedEn);
      expect(i18nInstance.t(key, { lng: "en" })).toBe(expectedEn);
      expect(i18nInstance.t(key, { lng: "zh-CN" })).toBe(expectedZh);
    }
  });

  it("registers the dashboard namespace and keeps en/zh-CN keys strictly aligned", () => {
    expect(NAMESPACES).toContain("dashboard");
    expect(Object.keys(enDashboard.dashboard.duration_filters)).toEqual(
      Object.keys(zhCnDashboard.dashboard.duration_filters)
    );
    expect(Object.keys(enDashboard.dashboard.issue_tabs)).toEqual(Object.keys(zhCnDashboard.dashboard.issue_tabs));
  });

  it("switches dynamically between en and zh-CN for all Batch P constant translation keys", async () => {
    const pairs: Array<[string, string, string]> = [
      // priority
      ["work_item_activity.priority.urgent", "Urgent", "紧急"],
      ["work_item_activity.priority.high", "High", "高"],
      ["work_item_activity.priority.medium", "Medium", "中"],
      ["work_item_activity.priority.low", "Low", "低"],
      ["work_item_activity.priority.none", "None", "无"],
      // state groups
      ["workspace_projects.state.backlog", "Backlog", "待办"],
      ["workspace_projects.state.unstarted", "Unstarted", "未开始"],
      ["workspace_projects.state.started", "Started", "进行中"],
      ["workspace_projects.state.completed", "Completed", "已完成"],
      ["workspace_projects.state.cancelled", "Cancelled", "已取消"],
      // dashboard duration & tabs
      ["dashboard.duration_filters.all_time", "All time", "全部时间"],
      ["dashboard.duration_filters.due_today", "Due today", "今日截止"],
      ["dashboard.duration_filters.due_this_week", "Due this week", "本周截止"],
      ["dashboard.duration_filters.due_this_month", "Due this month", "本月截止"],
      ["dashboard.duration_filters.due_this_year", "Due this year", "今年截止"],
      ["dashboard.duration_filters.custom", "Custom", "自定义"],
      ["dashboard.issue_tabs.upcoming", "Upcoming", "即将到期"],
      ["dashboard.issue_tabs.overdue", "Overdue", "已逾期"],
      ["dashboard.issue_tabs.marked_completed", "Marked completed", "已标记完成"],
      ["dashboard.issue_tabs.pending", "Pending", "待处理"],
      // auth password criteria
      ["auth.common.password.criteria.length", "Min 8 characters", "至少 8 个字符"],
      // calendar layouts & sample month/day
      ["work_item_activity.calendar.layouts.month", "Month layout", "月视图"],
      ["work_item_activity.calendar.layouts.week", "Week layout", "周视图"],
      ["work_item_activity.calendar.months.long.1", "January", "1月"],
      ["work_item_activity.calendar.days.short.0", "Sun", "周日"],
      ["management.profile.preferences.start_of_week.days.monday", "Monday", "星期一"],
      // estimate templates
      ["project_settings.estimates.systems.points.fibonacci", "Fibonacci", "斐波那契"],
      ["project_settings.estimates.systems.categories.t_shirt_sizes", "T-Shirt Sizes", "T恤尺码"],
      ["project_settings.estimates.systems.time.hours", "Hours", "小时"],
    ];

    await setLanguage("en");
    for (const [key, expectedEn] of pairs) {
      expect(i18nInstance.t(key)).toBe(expectedEn);
    }

    await setLanguage("zh-CN");
    for (const [key, , expectedZh] of pairs) {
      expect(i18nInstance.t(key)).toBe(expectedZh);
    }
  });
});
