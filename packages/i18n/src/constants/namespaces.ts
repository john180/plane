/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

export const NAMESPACES = [
  "accessibility",
  "admin",
  "app-metadata",
  "auth",
  "automation",
  "blocks",
  "calendar",
  "common",
  "cycle",
  "dashboard",
  "display-format",
  "editor",
  "editor-ui",
  "empty-state",
  "home",
  "inbox",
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
  "shared-errors",
  "space",
  "stickies",
  "stickies-links-errors",
  "web-shell",
  "work-item",
  "work-item-activity",
  "workspace",
  "workspace-settings",
] as const;

export type TNamespace = (typeof NAMESPACES)[number];

export const DEFAULT_NAMESPACE: TNamespace = "common";
