/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import { AttachOutline } from "@makeplane/propel/icons";
import { useTranslation } from "@plane/i18n";
// hooks
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
// components
import { IssueActivityBlockComponent, IssueLink } from "./";
import { makeSlotToken, renderLocalizedTemplate } from "./helpers/activity";

type TIssueAttachmentActivity = { activityId: string; showIssue?: boolean; ends: "top" | "bottom" | undefined };

export const IssueAttachmentActivity = observer(function IssueAttachmentActivity(props: TIssueAttachmentActivity) {
  const { activityId, showIssue = true, ends } = props;
  // hooks
  const { t } = useTranslation();
  const {
    activity: { getActivityById },
  } = useIssueDetail();

  const activity = getActivityById(activityId);

  if (!activity) return <></>;

  const isCreated = activity.verb === "created";
  const template = showIssue
    ? isCreated
      ? t("work_item_activity.issue_activity.attachment_uploaded_with_issue", { issue: makeSlotToken("issue") })
      : t("work_item_activity.issue_activity.attachment_removed_with_issue", { issue: makeSlotToken("issue") })
    : isCreated
      ? t("work_item_activity.issue_activity.attachment_uploaded")
      : t("work_item_activity.issue_activity.attachment_removed");

  return (
    <IssueActivityBlockComponent
      icon={<AttachOutline width={14} height={14} className="text-secondary" aria-hidden="true" />}
      activityId={activityId}
      ends={ends}
    >
      {renderLocalizedTemplate(template, { issue: <IssueLink activityId={activityId} /> })}
    </IssueActivityBlockComponent>
  );
});
