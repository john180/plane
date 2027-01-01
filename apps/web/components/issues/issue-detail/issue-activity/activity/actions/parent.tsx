/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import { ParentOutline } from "@makeplane/propel/icons";
import { useTranslation } from "@plane/i18n";
// hooks
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
// components
import { IssueActivityBlockComponent, IssueLink } from "./";
import { makeSlotToken, renderLocalizedTemplate } from "./helpers/activity";

type TIssueParentActivity = { activityId: string; showIssue?: boolean; ends: "top" | "bottom" | undefined };

export const IssueParentActivity = observer(function IssueParentActivity(props: TIssueParentActivity) {
  const { activityId, showIssue = true, ends } = props;
  // hooks
  const { t } = useTranslation();
  const {
    activity: { getActivityById },
  } = useIssueDetail();

  const activity = getActivityById(activityId);

  if (!activity) return <></>;

  const hasNewValue = Boolean(activity.new_value);
  const valueNode = (
    <span className="font-medium text-primary">
      {(hasNewValue ? activity.new_value : activity.old_value) || t("work_item_activity.common.a_work_item")}
    </span>
  );
  const template = showIssue
    ? hasNewValue
      ? t("work_item_activity.issue_activity.parent_set_with_issue", {
          value: makeSlotToken("value"),
          issue: makeSlotToken("issue"),
        })
      : t("work_item_activity.issue_activity.parent_removed_with_issue", {
          value: makeSlotToken("value"),
          issue: makeSlotToken("issue"),
        })
    : hasNewValue
      ? t("work_item_activity.issue_activity.parent_set", { value: makeSlotToken("value") })
      : t("work_item_activity.issue_activity.parent_removed", { value: makeSlotToken("value") });

  return (
    <IssueActivityBlockComponent
      icon={<ParentOutline className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />}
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
