/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import { AlignLeftOutline } from "@makeplane/propel/icons";
import { useTranslation } from "@plane/i18n";
// hooks
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
// components
import { IssueActivityBlockComponent, IssueLink } from "./";
import { makeSlotToken, renderLocalizedTemplate } from "./helpers/activity";

type TIssueDescriptionActivity = { activityId: string; showIssue?: boolean; ends: "top" | "bottom" | undefined };

export const IssueDescriptionActivity = observer(function IssueDescriptionActivity(props: TIssueDescriptionActivity) {
  const { activityId, showIssue = true, ends } = props;
  // hooks
  const { t } = useTranslation();
  const {
    activity: { getActivityById },
  } = useIssueDetail();

  const activity = getActivityById(activityId);

  if (!activity) return <></>;

  const template = showIssue
    ? t("work_item_activity.issue_activity.description_updated_with_issue", { issue: makeSlotToken("issue") })
    : t("work_item_activity.issue_activity.description_updated");

  return (
    <IssueActivityBlockComponent
      icon={<AlignLeftOutline width={14} height={14} className="text-secondary" aria-hidden="true" />}
      activityId={activityId}
      ends={ends}
    >
      {renderLocalizedTemplate(template, { issue: <IssueLink activityId={activityId} /> })}
    </IssueActivityBlockComponent>
  );
});
