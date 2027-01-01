/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { capitalizeFirstLetter, renderFormattedDate } from "@plane/utils";

type TTranslateFn = (key: string, params?: Record<string, any>) => string;

const SYSTEM_PRIORITY_KEYS = new Set(["urgent", "high", "medium", "low", "none"]);
const SYSTEM_STATE_GROUP_KEYS = new Set(["backlog", "unstarted", "started", "completed", "cancelled"]);

const DATE_FILTER_OPTION_KEY_MAP: Record<string, string> = {
  "1_weeks;after;fromnow": "work_item_activity.filters.date_options.1_weeks_after",
  "2_weeks;after;fromnow": "work_item_activity.filters.date_options.2_weeks_after",
  "1_months;after;fromnow": "work_item_activity.filters.date_options.1_months_after",
  "2_months;after;fromnow": "work_item_activity.filters.date_options.2_months_after",
  "1_weeks;before;fromnow": "work_item_activity.filters.date_options.1_weeks_before",
  "2_weeks;before;fromnow": "work_item_activity.filters.date_options.2_weeks_before",
  "1_months;before;fromnow": "work_item_activity.filters.date_options.1_months_before",
  today: "work_item_activity.filters.date_options.today",
  "today;custom;custom": "work_item_activity.filters.date_options.today",
  yesterday: "work_item_activity.filters.date_options.yesterday",
  "yesterday;custom;custom": "work_item_activity.filters.date_options.yesterday",
  last_7_days: "work_item_activity.filters.date_options.last_7_days",
  "last_7_days;custom;custom": "work_item_activity.filters.date_options.last_7_days",
  last_30_days: "work_item_activity.filters.date_options.last_30_days",
  "last_30_days;custom;custom": "work_item_activity.filters.date_options.last_30_days",
};

export const getLocalizedPriorityLabel = (t: TTranslateFn, priorityKey: string, fallback?: string): string => {
  const normalized = priorityKey.toLowerCase();
  if (SYSTEM_PRIORITY_KEYS.has(normalized)) {
    return t(`work_item_activity.priority.${normalized}`);
  }
  return fallback ?? priorityKey;
};

export const getLocalizedStateGroupLabel = (t: TTranslateFn, stateGroupKey: string, fallback?: string): string => {
  const normalized = stateGroupKey.toLowerCase();
  if (SYSTEM_STATE_GROUP_KEYS.has(normalized)) {
    return t(`workspace_projects.state.${normalized}`);
  }
  return fallback ?? stateGroupKey;
};

export const getLocalizedDateFilterOptionName = (t: TTranslateFn, value: string, fallback: string): string => {
  const translationKey = DATE_FILTER_OPTION_KEY_MAP[value];
  return translationKey ? t(translationKey) : fallback;
};

export const localizeDateFilterOptions = <T extends { name: string; value: string }>(
  t: TTranslateFn,
  options: T[]
): T[] =>
  options.map((option) => ({
    ...option,
    name: getLocalizedDateFilterOptionName(t, option.value, option.name),
  }));

export const formatLocalizedCustomDateFilterLabel = (t: TTranslateFn, value: string): string => {
  const dateParts = value.split(";");
  if (dateParts.length !== 2) return "";

  const [date, direction] = dateParts;
  const formattedDate = renderFormattedDate(date) ?? date;
  const normalizedDirection = direction.toLowerCase();

  if (normalizedDirection === "after") {
    return t("work_item_activity.filters.date_options.after_date", { date: formattedDate });
  }
  if (normalizedDirection === "before") {
    return t("work_item_activity.filters.date_options.before_date", { date: formattedDate });
  }

  return `${capitalizeFirstLetter(direction)} ${formattedDate}`;
};

type TWorkItemErrorScenario = "link" | "calendar" | "work_item" | "description_generate";

const extractRawApiErrorMessage = (error: unknown): string => {
  if (!error || typeof error !== "object") return "";
  const errObj = error as {
    data?: { error?: unknown; detail?: unknown };
    response?: { data?: { error?: unknown; detail?: unknown } };
    error?: unknown;
    detail?: unknown;
  };
  const candidate =
    errObj.data?.error ??
    errObj.data?.detail ??
    errObj.response?.data?.error ??
    errObj.response?.data?.detail ??
    errObj.error ??
    errObj.detail;
  return typeof candidate === "string" ? candidate.trim().toLowerCase() : "";
};

const extractApiErrorStatus = (error: unknown): number | undefined => {
  if (!error || typeof error !== "object") return undefined;
  const errObj = error as { status?: unknown; response?: { status?: unknown } };
  if (typeof errObj.status === "number") return errObj.status;
  if (typeof errObj.response?.status === "number") return errObj.response.status;
  return undefined;
};

export const getLocalizedWorkItemErrorMessage = (
  t: TTranslateFn,
  error: unknown,
  fallbackMessage: string,
  scenario: TWorkItemErrorScenario = "work_item"
): string => {
  const status = extractApiErrorStatus(error);
  const rawMessage = extractRawApiErrorMessage(error);

  if (scenario === "description_generate" && status === 429) {
    return t("issue.description.generate.rate_limit");
  }

  if (status === 403) {
    return t("work_item_activity.errors.permission_denied");
  }

  if (scenario === "link") {
    if (rawMessage.includes("invalid url")) {
      return t("work_item_activity.errors.invalid_url");
    }
    if (rawMessage.includes("url already exists")) {
      return t("work_item_activity.errors.duplicate_url");
    }
  }

  if (
    scenario === "calendar" &&
    (rawMessage.includes("start_date") || rawMessage.includes("target_date") || rawMessage.includes("due date"))
  ) {
    return t("issue.layouts.calendar.due_before_start");
  }

  return fallbackMessage;
};
