/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { capitalizeFirstLetter, renderFormattedDate } from "@plane/utils";
import {
  collectNormalizedErrorTexts,
  extractErrorHttpStatus,
  isDateOrderValidationError,
} from "../../../../helpers/module-quick-add-error.helper";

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

export const getLocalizedWorkItemErrorMessage = (
  t: TTranslateFn,
  error: unknown,
  fallbackMessage: string,
  scenario: TWorkItemErrorScenario = "work_item"
): string => {
  const status = extractErrorHttpStatus(error);
  const texts = collectNormalizedErrorTexts(error);

  if (scenario === "description_generate" && status === 429) {
    return t("issue.description.generate.rate_limit");
  }

  if (status === 403) {
    return t("work_item_activity.errors.permission_denied");
  }

  if (scenario === "link") {
    if (texts.some((text) => text.includes("invalid url"))) {
      return t("work_item_activity.errors.invalid_url");
    }
    if (texts.some((text) => text.includes("url already exists"))) {
      return t("work_item_activity.errors.duplicate_url");
    }
  }

  if ((scenario === "calendar" || scenario === "work_item") && isDateOrderValidationError(texts)) {
    return t("issue.layouts.calendar.due_before_start");
  }

  return fallbackMessage;
};
