/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
// icons
import { MembersOutline } from "@makeplane/propel/icons";
import { useTranslation } from "@plane/i18n";
// hooks;
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
// components
import { IssueActivityBlockComponent, IssueLink } from "./";
import { makeSlotToken, renderLocalizedTemplate } from "./helpers/activity";

type TIssueAssigneeActivity = { activityId: string; showIssue?: boolean; ends: "top" | "bottom" | undefined };

export const IssueAssigneeActivity = observer(function IssueAssigneeActivity(props: TIssueAssigneeActivity) {
  const { activityId, ends, showIssue = true } = props;
  // hooks
  const { t } = useTranslation();
  const {
    activity: { getActivityById },
  } = useIssueDetail();

  const activity = getActivityById(activityId);

  if (!activity) return <></>;

  const assigneeNode = (
    <a
      href={`/${activity.workspace_detail?.slug}/profile/${activity.new_identifier ?? activity.old_identifier}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center font-medium text-primary capitalize hover:underline"
    >
      {activity.new_value && activity.new_value !== "" ? activity.new_value : activity.old_value}
    </a>
  );
  const issueNode = <IssueLink activityId={activityId} />;
  const isAdded = activity.old_value === "";
  const template = showIssue
    ? isAdded
      ? t("work_item_activity.issue_activity.assignee_added_with_issue", {
          assignee: makeSlotToken("assignee"),
          issue: makeSlotToken("issue"),
        })
      : t("work_item_activity.issue_activity.assignee_removed_with_issue", {
          assignee: makeSlotToken("assignee"),
          issue: makeSlotToken("issue"),
        })
    : isAdded
      ? t("work_item_activity.issue_activity.assignee_added", { assignee: makeSlotToken("assignee") })
      : t("work_item_activity.issue_activity.assignee_removed", { assignee: makeSlotToken("assignee") });

  return (
    <IssueActivityBlockComponent
      icon={<MembersOutline className="h-3.5 w-3.5 flex-shrink-0 text-secondary" />}
      activityId={activityId}
      ends={ends}
    >
      {renderLocalizedTemplate(template, { assignee: assigneeNode, issue: issueNode })}
    </IssueActivityBlockComponent>
  );
});
