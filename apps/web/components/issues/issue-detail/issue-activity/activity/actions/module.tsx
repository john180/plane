/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
// hooks
import { ModuleOutline } from "@makeplane/propel/icons";
import { useTranslation } from "@plane/i18n";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
// components
import { IssueActivityBlockComponent } from "./";
import { makeSlotToken, renderLocalizedTemplate } from "./helpers/activity";
// icons

type TIssueModuleActivity = { activityId: string; ends: "top" | "bottom" | undefined };

export const IssueModuleActivity = observer(function IssueModuleActivity(props: TIssueModuleActivity) {
  const { activityId, ends } = props;
  // hooks
  const { t } = useTranslation();
  const {
    activity: { getActivityById },
  } = useIssueDetail();

  const activity = getActivityById(activityId);

  if (!activity) return <></>;

  const isCreated = activity.verb === "created";
  const isUpdated = activity.verb === "updated";
  const moduleId = isCreated || isUpdated ? activity.new_identifier : activity.old_identifier;
  const moduleName =
    (isCreated || isUpdated ? activity.new_value : activity.old_value) || t("work_item_activity.common.unknown_module");

  const moduleNode = (
    <a
      href={`/${activity.workspace_detail?.slug}/projects/${activity.project}/modules/${moduleId}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 truncate font-medium text-primary hover:underline"
    >
      <span className="truncate">{moduleName}</span>
    </a>
  );

  const template = isCreated
    ? t("work_item_activity.issue_activity.module_added", {
        issue: t("work_item_activity.common.this_work_item"),
        module: makeSlotToken("module"),
      })
    : isUpdated
      ? t("work_item_activity.issue_activity.module_set", { module: makeSlotToken("module") })
      : t("work_item_activity.issue_activity.module_removed", {
          issue: t("work_item_activity.common.this_work_item"),
          module: makeSlotToken("module"),
        });

  return (
    <IssueActivityBlockComponent
      icon={<ModuleOutline className="h-4 w-4 flex-shrink-0 text-secondary" />}
      activityId={activityId}
      ends={ends}
    >
      {renderLocalizedTemplate(template, { module: moduleNode })}
    </IssueActivityBlockComponent>
  );
});
