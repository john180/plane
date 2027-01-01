/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import { LabelsOutline } from "@makeplane/propel/icons";
import { useTranslation } from "@plane/i18n";
// hooks
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useLabel } from "@/hooks/store/use-label";
// components
import { IssueActivityBlockComponent, IssueLink, LabelActivityChip } from "./";
import { makeSlotToken, renderLocalizedTemplate } from "./helpers/activity";

type TIssueLabelActivity = { activityId: string; showIssue?: boolean; ends: "top" | "bottom" | undefined };

export const IssueLabelActivity = observer(function IssueLabelActivity(props: TIssueLabelActivity) {
  const { activityId, showIssue = true, ends } = props;
  // hooks
  const { t } = useTranslation();
  const {
    activity: { getActivityById },
  } = useIssueDetail();
  const { getLabelById } = useLabel();

  const activity = getActivityById(activityId);
  const oldLabelColor = getLabelById(activity?.old_identifier ?? "")?.color;
  const newLabelColor = getLabelById(activity?.new_identifier ?? "")?.color;

  if (!activity) return <></>;

  const isAdded = activity.old_value === "";
  const labelNode = (
    <LabelActivityChip
      name={(isAdded ? activity.new_value : activity.old_value) || t("work_item_activity.common.untitled_label")}
      color={isAdded ? newLabelColor : oldLabelColor}
    />
  );
  const template = showIssue
    ? isAdded
      ? t("work_item_activity.issue_activity.label_added_with_issue", {
          label: makeSlotToken("label"),
          issue: makeSlotToken("issue"),
        })
      : t("work_item_activity.issue_activity.label_removed_with_issue", {
          label: makeSlotToken("label"),
          issue: makeSlotToken("issue"),
        })
    : isAdded
      ? t("work_item_activity.issue_activity.label_added", { label: makeSlotToken("label") })
      : t("work_item_activity.issue_activity.label_removed", { label: makeSlotToken("label") });

  return (
    <IssueActivityBlockComponent
      icon={<LabelsOutline height={14} width={14} className="text-secondary" />}
      activityId={activityId}
      ends={ends}
    >
      {renderLocalizedTemplate(template, {
        label: labelNode,
        issue: <IssueLink activityId={activityId} />,
      })}
    </IssueActivityBlockComponent>
  );
});
