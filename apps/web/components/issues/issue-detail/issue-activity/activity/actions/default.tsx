/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
// plane imports
import { WorkItemsOutline } from "@makeplane/propel/icons";
import type { TTranslationStore } from "@plane/i18n";
import { useTranslation } from "@plane/i18n";
import { EInboxIssueSource } from "@plane/types";
// hooks
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
// local imports
import { IssueActivityBlockComponent } from "./";
import { makeSlotToken, renderLocalizedTemplate } from "./helpers/activity";

export const getLocalizedActivitySource = (source: string | undefined, t: TTranslationStore["t"]): string => {
  if (!source) return "";
  switch (source) {
    case EInboxIssueSource.FORMS:
      return t("workspace_notifications.activity_source.forms");
    case EInboxIssueSource.EMAIL:
      return t("workspace_notifications.activity_source.email");
    case EInboxIssueSource.IN_APP:
      return t("workspace_notifications.activity_source.in_app");
    default:
      return source;
  }
};

type TIssueDefaultActivity = { activityId: string; ends: "top" | "bottom" | undefined };

export const IssueDefaultActivity = observer(function IssueDefaultActivity(props: TIssueDefaultActivity) {
  const { activityId, ends } = props;
  // hooks
  const { t } = useTranslation();
  const {
    activity: { getActivityById },
  } = useIssueDetail();

  const activity = getActivityById(activityId);

  if (!activity) return <></>;
  const source = activity.source_data?.source;

  return (
    <IssueActivityBlockComponent
      activityId={activityId}
      icon={<WorkItemsOutline width={14} height={14} className="text-secondary" aria-hidden="true" />}
      ends={ends}
    >
      <>
        {activity.verb === "created" ? (
          source && source !== EInboxIssueSource.IN_APP ? (
            <span>
              {renderLocalizedTemplate(
                t("work_item_activity.issue_activity.created_via", { source: makeSlotToken("source") }),
                {
                  source: <span className="font-medium">{getLocalizedActivitySource(source, t)}</span>,
                }
              )}
            </span>
          ) : (
            <span>{t("work_item_activity.issue_activity.created")}</span>
          )
        ) : (
          <span>{t("work_item_activity.issue_activity.deleted")}</span>
        )}
      </>
    </IssueActivityBlockComponent>
  );
});
