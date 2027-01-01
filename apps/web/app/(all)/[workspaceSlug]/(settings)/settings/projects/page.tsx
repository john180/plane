/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useTranslation } from "@plane/i18n";
import { observer } from "mobx-react";
import { useTheme } from "next-themes";
// plane imports
import { Button } from "@makeplane/propel/components/button";
// assets
import ProjectDarkEmptyState from "@/app/assets/empty-state/project-settings/no-projects-dark.png?url";
import ProjectLightEmptyState from "@/app/assets/empty-state/project-settings/no-projects-light.png?url";
// components
import { NoProjectsPreview } from "@/components/previews/no-projects-preview";
// hooks
import { useCommandPalette } from "@/hooks/store/use-command-palette";

function ProjectSettingsPage() {
  const { t, currentLocale } = useTranslation();
  // store hooks
  const { resolvedTheme } = useTheme();
  const { toggleCreateProjectModal } = useCommandPalette();
  // derived values
  const isDark = resolvedTheme === "dark";
  const resolvedPath = isDark ? ProjectDarkEmptyState : ProjectLightEmptyState;
  return (
    <div className="mx-auto flex h-full max-w-[480px] flex-col items-center justify-center gap-4">
      {currentLocale === "zh-CN" ? (
        <NoProjectsPreview isDark={isDark} />
      ) : (
        <img src={resolvedPath} alt={t("project_settings.empty_state.no_projects")} />
      )}
      <div className="text-body-md-semibold text-tertiary">{t("project_settings.empty_state.no_projects")}</div>
      <div className="text-center text-body-xs-regular text-tertiary">
        {t("management.projects.empty_state.description")}
      </div>
      <div className="flex gap-2">
        <Button
          variant="primary"
          size="sm"
          stretch="auto"
          label={t("project_settings.empty_state.start_first_project")}
          onClick={() => toggleCreateProjectModal(true)}
        />
      </div>
    </div>
  );
}

export default observer(ProjectSettingsPage);
