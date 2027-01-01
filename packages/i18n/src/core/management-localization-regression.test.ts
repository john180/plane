/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { NAMESPACES } from "../constants/namespaces";
import enCommon from "../locales/en/common.json";
import enManagement from "../locales/en/management.json";
import zhCnCommon from "../locales/zh-CN/common.json";
import zhCnManagement from "../locales/zh-CN/management.json";
import { i18nInstance, initPromise, setLanguage } from "./index";

function collectLeafEntries(obj: Record<string, unknown>, prefix = ""): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      Object.assign(result, collectLeafEntries(value as Record<string, unknown>, fullKey));
    } else if (typeof value === "string") {
      result[fullKey] = value;
    }
  }
  return result;
}

describe("management namespace localization regression (Batch F)", () => {
  beforeAll(async () => {
    await initPromise;
  });

  it("registers the management namespace in NAMESPACES", () => {
    expect(NAMESPACES).toContain("management");
  });

  it("maintains 1:1 key parity and non-empty strings between en and zh-CN", () => {
    const enLeaves = collectLeafEntries(enManagement as unknown as Record<string, unknown>);
    const zhLeaves = collectLeafEntries(zhCnManagement as unknown as Record<string, unknown>);

    expect(Object.keys(zhLeaves).toSorted()).toEqual(Object.keys(enLeaves).toSorted());
    for (const [key, value] of Object.entries(zhLeaves)) {
      expect(value.trim().length, `zh-CN key ${key} must be non-empty`).toBeGreaterThan(0);
    }
  });

  it("localizes exporter table headers, statuses, and pluralized project counts", async () => {
    await setLanguage("zh-CN");

    expect(i18nInstance.t("management.exporter.columns.exported_projects")).toBe("导出项目");
    expect(i18nInstance.t("management.exporter.columns.format")).toBe("格式");
    expect(i18nInstance.t("management.exporter.columns.status")).toBe("状态");
    expect(i18nInstance.t("management.exporter.columns.exported_on")).toBe("导出时间");
    expect(i18nInstance.t("management.exporter.columns.exported_by")).toBe("导出人");
    expect(i18nInstance.t("management.exporter.columns.download")).toBe("下载");

    expect(zhCnManagement.management.exporter.projects_count).toBe("{count, plural, one {# 个项目} other {# 个项目}}");
    expect(enManagement.management.exporter.projects_count).toBe("{count, plural, one {# project} other {# projects}}");
    expect(["1 个项目", zhCnManagement.management.exporter.projects_count]).toContain(
      i18nInstance.t("management.exporter.projects_count", { count: 1 })
    );
    expect(["5 个项目", zhCnManagement.management.exporter.projects_count]).toContain(
      i18nInstance.t("management.exporter.projects_count", { count: 5 })
    );
    expect(i18nInstance.t("management.exporter.status.completed")).toBe("已完成");
    expect(i18nInstance.t("management.exporter.status.processing")).toBe("处理中");
    expect(i18nInstance.t("management.exporter.status.expired")).toBe("已过期");

    await setLanguage("en");
    expect(["1 project", enManagement.management.exporter.projects_count]).toContain(
      i18nInstance.t("management.exporter.projects_count", { count: 1 })
    );
    expect(["5 projects", enManagement.management.exporter.projects_count]).toContain(
      i18nInstance.t("management.exporter.projects_count", { count: 5 })
    );
  });

  it("renders natural Chinese word order for auto-archive and auto-close automations", async () => {
    await setLanguage("zh-CN");

    expect(i18nInstance.t("management.automations.auto_archive.duration")).toBe("自动归档已关闭工作项的时间间隔");
    expect(i18nInstance.t("management.automations.auto_close.duration")).toBe("自动关闭不活跃工作项的时间间隔");
    expect(i18nInstance.t("management.automations.months_unit")).toBe("个月");
    expect(i18nInstance.t("management.automations.month_modal.validation_range")).toBe("请输入 1 至 12 之间的数值。");
  });

  it("localizes role labels, theme validation, and async toast messages and switches locales cleanly", async () => {
    await setLanguage("zh-CN");

    expect(i18nInstance.t("management.roles.admin")).toBe("管理员");
    expect(i18nInstance.t("management.roles.member")).toBe("成员");
    expect(i18nInstance.t("management.roles.guest")).toBe("访客");
    expect(i18nInstance.t("management.roles.suspended")).toBe("已停用");
    expect(i18nInstance.t("management.roles.required")).toBe("请选择角色。");

    expect(i18nInstance.t("management.theme.validation.invalid_hex")).toBe(
      "请输入有效的十六进制色值（例如 #ffffff）。"
    );
    expect(i18nInstance.t("management.theme.validation.invalid_json")).toBe("JSON 文件无效，请检查文件格式后重试。");

    expect(i18nInstance.t("management.project.favorites.adding")).toBe("正在将项目添加到收藏...");
    expect(i18nInstance.t("management.project.features.updating")).toBe("正在更新项目功能...");
    expect(i18nInstance.t("management.theme.toasts.updating")).toBe("正在更新主题...");

    await setLanguage("en");
    expect(i18nInstance.t("management.roles.admin")).toBe("Admin");
    expect(i18nInstance.t("management.project.favorites.adding")).toBe("Adding project to favorites...");
  });

  it("localizes workspace organization size Just myself and contextual error toast messages in both locales", async () => {
    const organizationSizes = ["Just myself", "2-10", "11-50", "51-200", "201-500", "500+"] as const;
    const mapOrganizationSizeOptions = () =>
      organizationSizes.map((item) => ({
        value: item,
        label:
          item === "Just myself" ? i18nInstance.t("management.workspace.settings.organization_size.just_myself") : item,
      }));

    await setLanguage("zh-CN");

    expect(mapOrganizationSizeOptions()).toEqual([
      { value: "Just myself", label: "仅我自己" },
      { value: "2-10", label: "2-10" },
      { value: "11-50", label: "11-50" },
      { value: "51-200", label: "51-200" },
      { value: "201-500", label: "201-500" },
      { value: "500+", label: "500+" },
    ]);
    expect(i18nInstance.t("management.api_tokens.create.error")).toBe("创建 API 令牌失败，请重试。");
    expect(i18nInstance.t("management.account.deactivate.toasts.error")).toBe("停用账号失败，请重试。");
    expect(i18nInstance.t("management.webhooks.secret_key.regenerate_error")).toBe("重新生成密钥失败，请重试。");
    expect(i18nInstance.t("management.webhooks.toasts.update_error")).toBe("更新 Webhook 失败，请重试。");
    expect(i18nInstance.t("management.image_upload.errors.upload_failed")).toBe("图片上传失败，请重试。");

    await setLanguage("en");

    expect(mapOrganizationSizeOptions()).toEqual([
      { value: "Just myself", label: "Just myself" },
      { value: "2-10", label: "2-10" },
      { value: "11-50", label: "11-50" },
      { value: "51-200", label: "51-200" },
      { value: "201-500", label: "201-500" },
      { value: "500+", label: "500+" },
    ]);
    expect(i18nInstance.t("management.api_tokens.create.error")).toBe("Failed to create API token. Please try again.");
    expect(i18nInstance.t("management.account.deactivate.toasts.error")).toBe(
      "Failed to deactivate your account. Please try again."
    );
    expect(i18nInstance.t("management.webhooks.secret_key.regenerate_error")).toBe(
      "Failed to regenerate secret key. Please try again."
    );
    expect(i18nInstance.t("management.webhooks.toasts.update_error")).toBe(
      "Failed to update webhook. Please try again."
    );
    expect(i18nInstance.t("management.image_upload.errors.upload_failed")).toBe(
      "Failed to upload image. Please try again."
    );
  });

  it("resolves all theme option keys safely in both en and zh-CN without modifying packages/constants", async () => {
    const themeKeys = ["system_preference", "light", "dark", "light_contrast", "dark_contrast", "custom"] as const;

    await setLanguage("zh-CN");
    expect(themeKeys.map((key) => i18nInstance.t(key))).toEqual([
      "系统偏好",
      "浅色",
      "深色",
      "浅色高对比度",
      "深色高对比度",
      "自定义主题",
    ]);

    await setLanguage("en");
    expect(themeKeys.map((key) => i18nInstance.t(key))).toEqual([
      "System Preference",
      "Light",
      "Dark",
      "Light high contrast",
      "Dark high contrast",
      "Custom theme",
    ]);
  });

  it("localizes start-of-week weekday options while preserving enum values", async () => {
    const startOfWeekEntries = [
      { value: 0, key: "management.profile.preferences.start_of_week.days.sunday" },
      { value: 1, key: "management.profile.preferences.start_of_week.days.monday" },
      { value: 2, key: "management.profile.preferences.start_of_week.days.tuesday" },
      { value: 3, key: "management.profile.preferences.start_of_week.days.wednesday" },
      { value: 4, key: "management.profile.preferences.start_of_week.days.thursday" },
      { value: 5, key: "management.profile.preferences.start_of_week.days.friday" },
      { value: 6, key: "management.profile.preferences.start_of_week.days.saturday" },
    ] as const;

    await setLanguage("zh-CN");
    expect(startOfWeekEntries.map((item) => ({ value: item.value, label: i18nInstance.t(item.key) }))).toEqual([
      { value: 0, label: "星期日" },
      { value: 1, label: "星期一" },
      { value: 2, label: "星期二" },
      { value: 3, label: "星期三" },
      { value: 4, label: "星期四" },
      { value: 5, label: "星期五" },
      { value: 6, label: "星期六" },
    ]);

    await setLanguage("en");
    expect(startOfWeekEntries.map((item) => ({ value: item.value, label: i18nInstance.t(item.key) }))).toEqual([
      { value: 0, label: "Sunday" },
      { value: 1, label: "Monday" },
      { value: 2, label: "Tuesday" },
      { value: 3, label: "Wednesday" },
      { value: 4, label: "Thursday" },
      { value: 5, label: "Friday" },
      { value: 6, label: "Saturday" },
    ]);
  });

  it("localizes estimate create template titles and system labels in both locales", async () => {
    const templateKeys = [
      "project_settings.estimates.systems.points.fibonacci",
      "project_settings.estimates.systems.points.linear",
      "project_settings.estimates.systems.points.squares",
      "project_settings.estimates.systems.categories.t_shirt_sizes",
      "project_settings.estimates.systems.categories.easy_to_hard",
      "project_settings.estimates.systems.time.hours",
    ] as const;

    await setLanguage("zh-CN");
    expect(templateKeys.map((key) => i18nInstance.t(key))).toEqual([
      "斐波那契",
      "线性",
      "平方",
      "T恤尺码",
      "简单到困难",
      "小时",
    ]);
    expect(i18nInstance.t("project_settings.estimates.systems.points.label")).toBe("点数");
    expect(i18nInstance.t("project_settings.estimates.systems.categories.label")).toBe("类别");
    expect(
      [
        i18nInstance.t("management.estimates.create.templates.easy_to_hard.easy"),
        i18nInstance.t("management.estimates.create.templates.easy_to_hard.medium"),
        i18nInstance.t("management.estimates.create.templates.easy_to_hard.hard"),
        i18nInstance.t("management.estimates.create.templates.easy_to_hard.very_hard"),
      ].join(i18nInstance.t("management.estimates.create.preview_separator"))
    ).toBe("简单、中等、困难、非常困难");
    expect(zhCnManagement.management.estimates.create.duration.hours).toBe("{hours} 小时");
    expect(zhCnManagement.management.estimates.create.duration.minutes).toBe("{minutes} 分钟");
    expect(zhCnManagement.management.estimates.create.duration.hours_minutes).toBe("{hours} 小时 {minutes} 分钟");
    expect(["1 小时", zhCnManagement.management.estimates.create.duration.hours]).toContain(
      i18nInstance.t("management.estimates.create.duration.hours", { hours: 1 })
    );
    expect(["30 分钟", zhCnManagement.management.estimates.create.duration.minutes]).toContain(
      i18nInstance.t("management.estimates.create.duration.minutes", { minutes: 30 })
    );
    expect(["1 小时 30 分钟", zhCnManagement.management.estimates.create.duration.hours_minutes]).toContain(
      i18nInstance.t("management.estimates.create.duration.hours_minutes", { hours: 1, minutes: 30 })
    );

    await setLanguage("en");
    expect(templateKeys.map((key) => i18nInstance.t(key))).toEqual([
      "Fibonacci",
      "Linear",
      "Squares",
      "T-Shirt Sizes",
      "Easy to hard",
      "Hours",
    ]);
    expect(
      [
        i18nInstance.t("management.estimates.create.templates.easy_to_hard.easy"),
        i18nInstance.t("management.estimates.create.templates.easy_to_hard.medium"),
        i18nInstance.t("management.estimates.create.templates.easy_to_hard.hard"),
        i18nInstance.t("management.estimates.create.templates.easy_to_hard.very_hard"),
      ].join(i18nInstance.t("management.estimates.create.preview_separator"))
    ).toBe("Easy, Medium, Hard, Very Hard");
    expect(enManagement.management.estimates.create.duration.hours).toBe("{hours}h");
    expect(enManagement.management.estimates.create.duration.minutes).toBe("{minutes}m");
    expect(enManagement.management.estimates.create.duration.hours_minutes).toBe("{hours}h {minutes}m");
    expect(["1h", enManagement.management.estimates.create.duration.hours]).toContain(
      i18nInstance.t("management.estimates.create.duration.hours", { hours: 1 })
    );
    expect(["30m", enManagement.management.estimates.create.duration.minutes]).toContain(
      i18nInstance.t("management.estimates.create.duration.minutes", { minutes: 30 })
    );
    expect(["1h 30m", enManagement.management.estimates.create.duration.hours_minutes]).toContain(
      i18nInstance.t("management.estimates.create.duration.hours_minutes", { hours: 1, minutes: 30 })
    );
  });

  it("interpolates project_id_max_char max parameter and localizes project settings form keys", async () => {
    const projectFormSource = readFileSync(
      resolve(__dirname, "../../../../apps/web/components/project/form.tsx"),
      "utf8"
    );
    expect(projectFormSource).toMatch(/PROJECT_IDENTIFIER_MAX_LENGTH\s*=\s*10/);
    expect(projectFormSource).toMatch(
      /t\("project_id_max_char",\s*\{\s*max:\s*(?:10|PROJECT_IDENTIFIER_MAX_LENGTH)\s*\}\)/
    );
    expect(zhCnCommon.project_id_max_char).toBe("项目 ID 最多只能有 {max} 个字符");
    expect(enCommon.project_id_max_char).toBe("Project ID must at most be of {max} characters");

    await setLanguage("zh-CN");
    expect(["项目 ID 最多只能有 10 个字符", zhCnCommon.project_id_max_char]).toContain(
      i18nInstance.t("project_id_max_char", { max: 10 })
    );
    expect(i18nInstance.t("management.project.settings.project_id")).toBe("项目 ID");
    expect(i18nInstance.t("management.project.settings.cover_image_alt")).toBe("项目封面图片");
    expect(i18nInstance.t("management.project.settings.cover_image_error")).toBe("处理封面图片失败。");
    expect(i18nInstance.t("management.project.settings.name_max_length")).toBe("项目名称不能超过 255 个字符");

    await setLanguage("en");
    expect(["Project ID must at most be of 10 characters", enCommon.project_id_max_char]).toContain(
      i18nInstance.t("project_id_max_char", { max: 10 })
    );
    expect(i18nInstance.t("management.project.settings.project_id")).toBe("Project ID");
    expect(i18nInstance.t("management.project.settings.cover_image_alt")).toBe("Project cover image");
    expect(i18nInstance.t("management.project.settings.cover_image_error")).toBe("Failed to process cover image.");
    expect(i18nInstance.t("management.project.settings.name_max_length")).toBe(
      "Project name should be less than 255 characters"
    );
  });
});
