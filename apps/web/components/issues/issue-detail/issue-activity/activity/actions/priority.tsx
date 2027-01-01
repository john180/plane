/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import { PriorityOutline } from "@makeplane/propel/icons";
import { useTranslation } from "@plane/i18n";
// hooks
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
// components
import { IssueActivityBlockComponent, IssueLink } from "./";
import { getLocalizedPriority, makeSlotToken, renderLocalizedTemplate } from "./helpers/activity";

type TIssuePriorityActivity = { activityId: string; showIssue?: boolean; ends: "top" | "bottom" | undefined };

export const IssuePriorityActivity = observer(function IssuePriorityActivity(props: TIssuePriorityActivity) {
  const { activityId, showIssue = true, ends } = props;
  // hooks
  const { t } = useTranslation();
  const {
    activity: { getActivityById },
  } = useIssueDetail();

  const activity = getActivityById(activityId);

  if (!activity) return <></>;

  const valueNode = <span className="font-medium text-primary">{getLocalizedPriority(activity.new_value, t)}</span>;
  const template = showIssue
    ? t("work_item_activity.issue_activity.priority_set_with_issue", {
        value: makeSlotToken("value"),
        issue: makeSlotToken("issue"),
      })
    : t("work_item_activity.issue_activity.priority_set", { value: makeSlotToken("value") });

  return (
    <IssueActivityBlockComponent
      icon={<PriorityOutline className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />}
      activityId={activityId}
      ends={ends}
    >
      {renderLocalizedTemplate(template, {
        value: valueNode,
        issue: <IssueLink activityId={activityId} />,
      })}
    </IssueActivityBlockComponent>
  );
});
