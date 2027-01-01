/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import React from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { NAMESPACES } from "../constants/namespaces";
import enActiveCyclesPreview from "../locales/en/active-cycles-preview.json";
import zhActiveCyclesPreview from "../locales/zh-CN/active-cycles-preview.json";
import { TranslationProvider } from "../provider";
import { i18nInstance, initPromise, setLanguage } from "./index";

const REPO_ROOT = path.resolve(__dirname, "../../../..");
const PREVIEW_COMPONENT_PATH = path.join(
  REPO_ROOT,
  "apps/web/components/active-cycles/workspace-active-cycles-preview.tsx"
);
const UPGRADE_COMPONENT_PATH = path.join(
  REPO_ROOT,
  "apps/web/components/active-cycles/workspace-active-cycles-upgrade.tsx"
);
const REACT_DOM_SERVER_PATH = path.join(REPO_ROOT, "apps/web/node_modules/react-dom/server.node.js");

function collectLeafKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [key, value] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object") {
      keys.push(...collectLeafKeys(value as Record<string, unknown>, next));
    } else {
      keys.push(next);
    }
  }
  return keys.toSorted();
}

async function renderPreviewHtml(isDarkMode: boolean): Promise<string> {
  const [{ WorkspaceActiveCyclesPreview }, reactDomServer] = (await Promise.all([
    import(pathToFileURL(PREVIEW_COMPONENT_PATH).href),
    import(pathToFileURL(REACT_DOM_SERVER_PATH).href),
  ])) as [
    { WorkspaceActiveCyclesPreview: React.ComponentType<{ isDarkMode: boolean }> },
    { renderToStaticMarkup: (element: React.ReactElement) => string },
  ];

  return reactDomServer.renderToStaticMarkup(
    React.createElement(TranslationProvider, null, React.createElement(WorkspaceActiveCyclesPreview, { isDarkMode }))
  );
}

describe("Batch P2 active-cycles-preview namespace and component rendering regressions", () => {
  beforeEach(async () => {
    await initPromise;
    await setLanguage("en");
  });

  it("registers active-cycles-preview in NAMESPACES with strict en and zh-CN key parity", () => {
    expect(NAMESPACES).toContain("active-cycles-preview");
    expect(collectLeafKeys(zhActiveCyclesPreview)).toEqual(collectLeafKeys(enActiveCyclesPreview));
    expect("status_todo" in zhActiveCyclesPreview.active_cycles_preview.high_priority).toBe(false);
  });

  it("translates Active Cycles preview and upgrade page copy consistently across en -> zh-CN -> en", async () => {
    expect(i18nInstance.t("active_cycles_preview.images.progress_and_burndown_alt")).toBe(
      "Active Cycles preview showing cycle progress breakdown and work item burndown chart"
    );
    expect(i18nInstance.t("active_cycles_preview.images.high_priority_work_items_alt")).toBe(
      "Active Cycles preview showing high-priority work items list"
    );
    expect(i18nInstance.t("active_cycles_preview.days_left", { count: 1 })).toBe("1 day left");
    expect(i18nInstance.t("active_cycles_preview.days_left", { count: 5 })).toBe("5 days left");
    expect(i18nInstance.t("active_cycles_preview.closed_ratio", { completed: 8, total: 20 })).toBe(
      "8/20 work items closed"
    );
    expect(i18nInstance.t("active_cycles_preview.work_item_count", { count: 1 })).toBe("1 work item");
    expect(i18nInstance.t("active_cycles_preview.work_item_count", { count: 8 })).toBe("8 work items");
    expect(i18nInstance.t("active_cycles_preview.burndown.pending_count", { count: 1 })).toBe("Pending: 1 work item");
    expect(i18nInstance.t("active_cycles_preview.burndown.pending_count", { count: 12 })).toBe(
      "Pending: 12 work items"
    );

    await setLanguage("zh-CN");

    expect(i18nInstance.t("active_cycles_preview.images.progress_and_burndown_alt")).toBe(
      "活动周期预览，展示周期进度分布与工作项燃尽图"
    );
    expect(i18nInstance.t("active_cycles_preview.images.high_priority_work_items_alt")).toBe(
      "活动周期预览，展示高优先级工作项列表"
    );
    expect(i18nInstance.t("active_cycles_preview.region_label")).toBe("活动周期示例预览");
    expect(i18nInstance.t("active_cycles_preview.sample_badge")).toBe("示例预览");
    expect(i18nInstance.t("active_cycles_preview.days_left", { count: 5 })).toBe("剩余 5 天");
    expect(i18nInstance.t("active_cycles_preview.closed_ratio", { completed: 8, total: 20 })).toBe(
      "已完成 8/20 个工作项"
    );
    expect(i18nInstance.t("active_cycles_preview.work_item_count", { count: 8 })).toBe("8 个工作项");
    expect(i18nInstance.t("active_cycles_preview.burndown.title")).toBe("工作项燃尽图");
    expect(i18nInstance.t("active_cycles_preview.burndown.ideal")).toBe("理想进度");
    expect(i18nInstance.t("active_cycles_preview.burndown.pending_count", { count: 12 })).toBe("待处理：12 个工作项");
    expect(i18nInstance.t("active_cycles_preview.high_priority.title")).toBe("高优先级工作项");
    expect(i18nInstance.t("active_cycles_preview.high_priority.view_more")).toBe("查看更多");
    expect(i18nInstance.t("project_cycles.active_cycle.progress")).toBe("进度");
    expect(i18nInstance.t("workspace_projects.state.backlog")).toBe("待办");
    expect(i18nInstance.t("workspace_projects.state.unstarted")).toBe("未开始");
    expect(i18nInstance.t("workspace_projects.state.started")).toBe("进行中");
    expect(i18nInstance.t("workspace_projects.state.completed")).toBe("已完成");
    expect(i18nInstance.t("reporting.cycles.cancelled_excluded", { count: 2 })).toBe(
      "已从本报告中排除 2 个已取消的工作项。"
    );

    // Polished Active Cycles upgrade page copy in zh-CN
    expect(i18nInstance.t("on_demand_snapshots_of_all_your_cycles")).toBe("随时查看所有周期的进展");
    expect(i18nInstance.t("active_cycles_description")).toBe(
      "集中查看各项目正在进行的周期，跟踪高优先级工作项，及时发现进度异常。"
    );
    expect(i18nInstance.t("10000_feet_view_description")).not.toContain("放大视角");
    expect(i18nInstance.t("compare_burndowns_description")).toContain("燃尽图");
    expect(i18nInstance.t("stay_ahead_of_blockers")).not.toContain("提前预防阻塞");

    await setLanguage("en");

    expect(i18nInstance.t("active_cycles_preview.sample_badge")).toBe("Sample preview");
    expect(i18nInstance.t("active_cycles_preview.high_priority.title")).toBe("High priority work items");
    expect(i18nInstance.t("project_cycles.active_cycle.progress")).toBe("Progress");
    expect(i18nInstance.t("on_demand_snapshots_of_all_your_cycles")).toBe("On-demand snapshots of all your cycles");
  });

  it("renders WorkspaceActiveCyclesPreview in zh-CN with consistent counts, unified state markers, theme variants, and zero interactive controls", async () => {
    const enHtml = await renderPreviewHtml(false);
    expect(enHtml).toContain('aria-label="Active Cycles sample preview"');
    expect(enHtml).toContain("Sample preview");
    expect(enHtml).toContain("8/20 work items closed");
    expect(enHtml).toContain("Pending: 12 work items");
    expect(enHtml).toContain("High priority work items");

    await setLanguage("zh-CN");
    const zhLightHtml = await renderPreviewHtml(false);
    const zhDarkHtml = await renderPreviewHtml(true);

    for (const expected of [
      'role="region"',
      'aria-label="活动周期示例预览"',
      "示例预览",
      "示例项目",
      "剩余 5 天",
      "进度",
      "已完成 8/20 个工作项",
      "已完成",
      "进行中",
      "未开始",
      "待办",
      "8 个工作项",
      "6 个工作项",
      "4 个工作项",
      "2 个工作项",
      "已从本报告中排除 2 个已取消的工作项。",
      "工作项燃尽图",
      "理想进度",
      "当前",
      "待处理：12 个工作项",
      ">20</text>",
      ">10</text>",
      ">0</text>",
      "2月10日",
      "2月17日",
      "2月19日",
      "2月24日",
      "高优先级工作项",
      "目录系统升级",
      "核心接口联调",
      "发布前回归验证",
      "2月22日",
      "查看更多",
    ]) {
      expect(zhLightHtml).toContain(expected);
    }

    // Unified state dot colors: DEMO-1 (未开始) uses #f97316, DEMO-2 & DEMO-3 (进行中) both use #f59e0b
    expect(zhLightHtml).not.toContain("#10b981");
    expect(zhLightHtml).toContain("background-color:#f97316");
    expect(zhLightHtml).toContain("background-color:#f59e0b");

    for (const forbidden of [
      "Progress",
      "issues closed",
      "Completed",
      "Started",
      "Unstarted",
      "Backlog",
      "Issue Burndown",
      "Pending issues",
      "High Priority issues",
      "In-progress",
      "View more",
      "days left",
      ">0.5</text>",
    ]) {
      expect(zhLightHtml).not.toContain(forbidden);
    }

    // Light vs Dark theme surface differentiation
    expect(zhLightHtml).toContain("bg-[#ffffff]");
    expect(zhDarkHtml).toContain("bg-[#18181b]");
    expect(zhDarkHtml).toContain("border-[#2e2e32]");

    // Strictly display-only, non-interactive
    expect(zhLightHtml).toContain("pointer-events-none");
    expect(zhLightHtml).not.toMatch(/<button[\s>]/i);
    expect(zhLightHtml).not.toMatch(/<a[\s>]/i);
    expect(zhLightHtml).not.toMatch(/<input[\s>]/i);
    expect(zhLightHtml).not.toMatch(/<select[\s>]/i);
    expect(zhLightHtml).not.toMatch(/<textarea[\s>]/i);
    expect(zhLightHtml).not.toMatch(/tabindex=/i);

    // Round-trip back to English
    await setLanguage("en");
    const roundTripEnHtml = await renderPreviewHtml(false);
    expect(roundTripEnHtml).toContain("Sample preview");
    expect(roundTripEnHtml).toContain("8/20 work items closed");
    expect(roundTripEnHtml).not.toContain("示例预览");
  }, 15_000);

  it("removes meaningless alt attributes and preserves English static image fallback in WorkspaceActiveCyclesUpgrade", () => {
    const upgradeSource = fs.readFileSync(UPGRADE_COMPONENT_PATH, "utf8");
    expect(upgradeSource).not.toContain('alt="l-1"');
    expect(upgradeSource).not.toContain('alt="r-1"');
    expect(upgradeSource).not.toContain('alt="r-2"');
    expect(upgradeSource).toContain('t("active_cycles_preview.images.progress_and_burndown_alt")');
    expect(upgradeSource).toContain('t("active_cycles_preview.images.high_priority_work_items_alt")');
    expect(upgradeSource).toContain("WorkspaceActiveCyclesPreview");
  });
});
