/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// types
import type { TIssuesListTypes } from "@plane/types";

export enum EDurationFilters {
  NONE = "none",
  TODAY = "today",
  THIS_WEEK = "this_week",
  THIS_MONTH = "this_month",
  THIS_YEAR = "this_year",
  CUSTOM = "custom",
}

// filter duration options
export const DURATION_FILTER_OPTIONS: {
  key: EDurationFilters;
  i18n_label: string;
}[] = [
  {
    key: EDurationFilters.NONE,
    i18n_label: "dashboard.duration_filters.all_time",
  },
  {
    key: EDurationFilters.TODAY,
    i18n_label: "dashboard.duration_filters.due_today",
  },
  {
    key: EDurationFilters.THIS_WEEK,
    i18n_label: "dashboard.duration_filters.due_this_week",
  },
  {
    key: EDurationFilters.THIS_MONTH,
    i18n_label: "dashboard.duration_filters.due_this_month",
  },
  {
    key: EDurationFilters.THIS_YEAR,
    i18n_label: "dashboard.duration_filters.due_this_year",
  },
  {
    key: EDurationFilters.CUSTOM,
    i18n_label: "dashboard.duration_filters.custom",
  },
];

// random background colors for project cards
export const PROJECT_BACKGROUND_COLORS = [
  "bg-gray-500/20",
  "bg-success-subtle",
  "bg-danger-subtle",
  "bg-orange-500/20",
  "bg-blue-500/20",
  "bg-yellow-500/20",
  "bg-pink-500/20",
  "bg-purple-500/20",
];

// assigned and created issues widgets tabs list
export const FILTERED_ISSUES_TABS_LIST: {
  key: TIssuesListTypes;
  i18n_label: string;
}[] = [
  {
    key: "upcoming",
    i18n_label: "dashboard.issue_tabs.upcoming",
  },
  {
    key: "overdue",
    i18n_label: "dashboard.issue_tabs.overdue",
  },
  {
    key: "completed",
    i18n_label: "dashboard.issue_tabs.marked_completed",
  },
];

// assigned and created issues widgets tabs list
export const UNFILTERED_ISSUES_TABS_LIST: {
  key: TIssuesListTypes;
  i18n_label: string;
}[] = [
  {
    key: "pending",
    i18n_label: "dashboard.issue_tabs.pending",
  },
  {
    key: "completed",
    i18n_label: "dashboard.issue_tabs.marked_completed",
  },
];

export type TLinkOptions = {
  userId: string | undefined;
};
