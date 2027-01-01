/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import { EstimateOutline } from "@makeplane/propel/icons";
import { useTranslation } from "@plane/i18n";
// hooks
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
// components
import { IssueActivityBlockComponent, IssueLink } from "./";
import { makeSlotToken, renderLocalizedTemplate } from "./helpers/activity";

type TIssueEstimateActivity = { activityId: string; showIssue?: boolean; ends: "top" | "bottom" | undefined };

export const IssueEstimateActivity = observer(function IssueEstimateActivity(props: TIssueEstimateActivity) {
  const { activityId, showIssue = true, ends } = props;
  // hooks
  const { t } = useTranslation();
  const {
    activity: { getActivityById },
  } = useIssueDetail();

  const activity = getActivityById(activityId);

  if (!activity) return <></>;

  const hasNewValue = Boolean(activity.new_value);
  const value = hasNewValue ? activity.new_value : activity.old_value;
  const template = hasNewValue
    ? showIssue
      ? t("work_item_activity.issue_activity.estimate_set_with_issue", {
          value: makeSlotToken("value"),
          issue: makeSlotToken("issue"),
        })
      : t("work_item_activity.issue_activity.estimate_set", { value: makeSlotToken("value") })
    : value
      ? showIssue
        ? t("work_item_activity.issue_activity.estimate_removed_value_with_issue", {
            value: makeSlotToken("value"),
            issue: makeSlotToken("issue"),
          })
        : t("work_item_activity.issue_activity.estimate_removed_value", { value: makeSlotToken("value") })
      : showIssue
        ? t("work_item_activity.issue_activity.estimate_removed_with_issue", { issue: makeSlotToken("issue") })
        : t("work_item_activity.issue_activity.estimate_removed");

  return (
    <IssueActivityBlockComponent
      icon={<EstimateOutline className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />}
      activityId={activityId}
      ends={ends}
    >
      {renderLocalizedTemplate(template, {
        value,
        issue: <IssueLink activityId={activityId} />,
      })}
    </IssueActivityBlockComponent>
  );
});
