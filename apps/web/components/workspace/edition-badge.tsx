/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
// ui
import { useTranslation } from "@plane/i18n";
import { Button } from "@makeplane/propel/components/button";
import { Tooltip } from "@makeplane/propel/components/tooltip";
// hooks
import { useInstanceVersionLabel } from "@/hooks/use-instance-version";
import { usePlatformOS } from "@/hooks/use-platform-os";

export const WorkspaceEditionBadge = observer(function WorkspaceEditionBadge() {
  // translation
  const { t } = useTranslation();
  // platform
  const { isMobile } = usePlatformOS();
  const versionLabel = useInstanceVersionLabel();

  return (
    <Tooltip label={versionLabel} disabled={isMobile || !versionLabel}>
      <Button
        variant="tertiary"
        size="md"
        stretch="auto"
        label={t("management.workspace.edition.community")}
        aria-label={t("aria_labels.projects_sidebar.edition_badge")}
      />
    </Tooltip>
  );
});
