/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// plane imports
import {
  AiStarFourOutline,
  ImageOutline,
  LockOutline,
  MailOutline,
  SettingsOutline,
  WorkspaceOutline,
} from "@makeplane/propel/icons";
import type { TTranslationStore } from "@plane/i18n";
// types
import type { TSidebarMenuItem } from "./types";

export type TCoreSidebarMenuKey = "general" | "email" | "workspace" | "authentication" | "ai" | "image";

export const getCoreSidebarMenuLinks = (t: TTranslationStore["t"]): Record<TCoreSidebarMenuKey, TSidebarMenuItem> => ({
  general: {
    Icon: SettingsOutline,
    name: t("admin.sidebar.menu.general.name"),
    description: t("admin.sidebar.menu.general.description"),
    href: `/general/`,
  },
  email: {
    Icon: MailOutline,
    name: t("admin.sidebar.menu.email.name"),
    description: t("admin.sidebar.menu.email.description"),
    href: `/email/`,
  },
  workspace: {
    Icon: WorkspaceOutline,
    name: t("admin.sidebar.menu.workspace.name"),
    description: t("admin.sidebar.menu.workspace.description"),
    href: `/workspace/`,
  },
  authentication: {
    Icon: LockOutline,
    name: t("admin.sidebar.menu.authentication.name"),
    description: t("admin.sidebar.menu.authentication.description"),
    href: `/authentication/`,
  },
  ai: {
    Icon: AiStarFourOutline,
    name: t("admin.sidebar.menu.ai.name"),
    description: t("admin.sidebar.menu.ai.description"),
    href: `/ai/`,
  },
  image: {
    Icon: ImageOutline,
    name: t("admin.sidebar.menu.image.name"),
    description: t("admin.sidebar.menu.image.description"),
    href: `/image/`,
  },
});
