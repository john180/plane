/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import { ChatOutline } from "@makeplane/propel/icons";
import { useTranslation } from "@plane/i18n";
// hooks
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
// components
import { IssueActivityBlockComponent, IssueLink } from "./";
import { makeSlotToken, renderLocalizedTemplate } from "./helpers/activity";

type TIssueLinkActivity = { activityId: string; showIssue?: boolean; ends: "top" | "bottom" | undefined };

export const IssueLinkActivity = observer(function IssueLinkActivity(props: TIssueLinkActivity) {
  const { activityId, showIssue = false, ends } = props;
  // hooks
  const { t } = useTranslation();
  const {
    activity: { getActivityById },
  } = useIssueDetail();

  const activity = getActivityById(activityId);

  if (!activity) return <></>;

  const isCreated = activity.verb === "created";
  const isUpdated = activity.verb === "updated";
  const linkHref = `${isCreated ? activity.new_value : activity.old_value}`;
  const linkNode = (
    <a
      href={linkHref}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
    >
      {t("work_item_activity.common.link")}
    </a>
  );

  const template = showIssue
    ? isCreated
      ? t("work_item_activity.issue_activity.link_added_with_issue", {
          link: makeSlotToken("link"),
          issue: makeSlotToken("issue"),
        })
      : isUpdated
        ? t("work_item_activity.issue_activity.link_updated_with_issue", {
            link: makeSlotToken("link"),
            issue: makeSlotToken("issue"),
          })
        : t("work_item_activity.issue_activity.link_removed_with_issue", {
            link: makeSlotToken("link"),
            issue: makeSlotToken("issue"),
          })
    : isCreated
      ? t("work_item_activity.issue_activity.link_added", { link: makeSlotToken("link") })
      : isUpdated
        ? t("work_item_activity.issue_activity.link_updated", { link: makeSlotToken("link") })
        : t("work_item_activity.issue_activity.link_removed", { link: makeSlotToken("link") });

  return (
    <IssueActivityBlockComponent
      icon={<ChatOutline width={14} height={14} className="text-secondary" aria-hidden="true" />}
      activityId={activityId}
      ends={ends}
    >
      {renderLocalizedTemplate(template, {
        link: linkNode,
        issue: <IssueLink activityId={activityId} />,
      })}
    </IssueActivityBlockComponent>
  );
});
