/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
// hooks
import { CyclesOutline } from "@makeplane/propel/icons";
import { useTranslation } from "@plane/i18n";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
// components
import { IssueActivityBlockComponent } from "./";
import { makeSlotToken, renderLocalizedTemplate } from "./helpers/activity";
// icons

type TIssueCycleActivity = { activityId: string; ends: "top" | "bottom" | undefined };

export const IssueCycleActivity = observer(function IssueCycleActivity(props: TIssueCycleActivity) {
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
  const cycleId = isCreated || isUpdated ? activity.new_identifier : activity.old_identifier;
  const cycleName =
    (isCreated || isUpdated ? activity.new_value : activity.old_value || activity.new_value) ||
    t("work_item_activity.common.unknown_cycle");

  const cycleNode = (
    <a
      href={`/${activity.workspace_detail?.slug}/projects/${activity.project}/cycles/${cycleId}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 truncate font-medium text-primary hover:underline"
    >
      <span className="truncate">{cycleName}</span>
    </a>
  );

  const template = isCreated
    ? t("work_item_activity.issue_activity.cycle_added", {
        issue: t("work_item_activity.common.this_work_item"),
        cycle: makeSlotToken("cycle"),
      })
    : isUpdated
      ? t("work_item_activity.issue_activity.cycle_set", { cycle: makeSlotToken("cycle") })
      : t("work_item_activity.issue_activity.cycle_removed", {
          issue: t("work_item_activity.common.this_work_item"),
          cycle: makeSlotToken("cycle"),
        });

  return (
    <IssueActivityBlockComponent
      icon={<CyclesOutline className="h-4 w-4 flex-shrink-0 text-secondary" />}
      activityId={activityId}
      ends={ends}
    >
      {renderLocalizedTemplate(template, { cycle: cycleNode })}
    </IssueActivityBlockComponent>
  );
});
