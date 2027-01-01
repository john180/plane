/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import { CalendarOutline } from "@makeplane/propel/icons";
import { useTranslation } from "@plane/i18n";
// hooks
import { renderFormattedDate } from "@plane/utils";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
// components
import { IssueActivityBlockComponent, IssueLink } from "./";
import { makeSlotToken, renderLocalizedTemplate } from "./helpers/activity";
// helpers

type TIssueTargetDateActivity = { activityId: string; showIssue?: boolean; ends: "top" | "bottom" | undefined };

export const IssueTargetDateActivity = observer(function IssueTargetDateActivity(props: TIssueTargetDateActivity) {
  const { activityId, showIssue = true, ends } = props;
  // hooks
  const { t } = useTranslation();
  const {
    activity: { getActivityById },
  } = useIssueDetail();

  const activity = getActivityById(activityId);

  if (!activity) return <></>;

  const hasNewValue = Boolean(activity.new_value);
  const dateNode = hasNewValue ? (
    <span className="font-medium text-primary">{renderFormattedDate(activity.new_value)}</span>
  ) : null;
  const template = showIssue
    ? hasNewValue
      ? t("work_item_activity.issue_activity.target_date_set_with_issue", {
          date: makeSlotToken("date"),
          issue: makeSlotToken("issue"),
        })
      : t("work_item_activity.issue_activity.target_date_removed_with_issue", { issue: makeSlotToken("issue") })
    : hasNewValue
      ? t("work_item_activity.issue_activity.target_date_set", { date: makeSlotToken("date") })
      : t("work_item_activity.issue_activity.target_date_removed");

  return (
    <IssueActivityBlockComponent
      icon={<CalendarOutline width={14} height={14} className="text-secondary" aria-hidden="true" />}
      activityId={activityId}
      ends={ends}
    >
      {renderLocalizedTemplate(template, {
        date: dateNode,
        issue: <IssueLink activityId={activityId} />,
      })}
    </IssueActivityBlockComponent>
  );
});
