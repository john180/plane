/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

export const NAMESPACES = [
  "accessibility",
  "active-cycles-preview",
  "admin",
  "app-metadata",
  "auth",
  "automation",
  "calendar",
  "common",
  "cycle",
  "dashboard",
  "display-format",
  "editor",
  "empty-state",
  "home",
  "icon-picker",
  "inbox",
  "insights",
  "integration",
  "management",
  "module",
  "navigation",
  "notification",
  "page",
  "power-k",
  "project",
  "project-settings",
  "reporting",
  "role-auth",
  "settings",
  "shared-copy",
  "shared-errors",
  "space",
  "spreadsheet-sort",
  "stickies",
  "stickies-links-errors",
  "timezone",
  "ui-a11y",
  "ui-copy",
  "web-shell",
  "work-item",
  "work-item-activity",
  "workspace",
  "workspace-notifications",
  "workspace-settings",
] as const;

export type TNamespace = (typeof NAMESPACES)[number];

export const DEFAULT_NAMESPACE: TNamespace = "common";
