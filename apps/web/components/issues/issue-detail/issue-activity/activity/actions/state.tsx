/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
// hooks
import { StateOutline } from "@makeplane/propel/icons";
import { useTranslation } from "@plane/i18n";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useProjectState } from "@/hooks/store/use-project-state";
// components
import { IssueActivityBlockComponent, IssueLink } from "./";
import { getLocalizedActivityStateValue, makeSlotToken, renderLocalizedTemplate } from "./helpers/activity";
// icons

type TIssueStateActivity = { activityId: string; showIssue?: boolean; ends: "top" | "bottom" | undefined };

export const IssueStateActivity = observer(function IssueStateActivity(props: TIssueStateActivity) {
  const { activityId, showIssue = true, ends } = props;
  // hooks
  const { t } = useTranslation();
  const {
    activity: { getActivityById },
  } = useIssueDetail();
  const { getStateById, getIntakeStateById } = useProjectState();

  const activity = getActivityById(activityId);

  if (!activity) return <></>;

  const stateValue = getLocalizedActivityStateValue({
    field: activity.field,
    projectId: activity.project,
    stateId: activity.new_identifier,
    rawValue: activity.new_value,
    getStateById: (stateId) => getStateById(stateId) ?? getIntakeStateById(stateId),
    t,
  });

  const valueNode = <span className="font-medium text-primary">{stateValue || t("none")}</span>;
  const template = showIssue
    ? t("work_item_activity.issue_activity.state_set_with_issue", {
        value: makeSlotToken("value"),
        issue: makeSlotToken("issue"),
      })
    : t("work_item_activity.issue_activity.state_set", { value: makeSlotToken("value") });

  return (
    <IssueActivityBlockComponent
      icon={<StateOutline className="h-4 w-4 flex-shrink-0 text-secondary" />}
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
