/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect } from "react";
import { observer } from "mobx-react";
import { useParams } from "next/navigation";
// store hooks
// icons
import {
  ArchiveOutline,
  AttachOutline,
  CalendarOutline,
  ChatOutline,
  CyclesOutline,
  DuplicateOfOutline,
  EpicOutline,
  EstimateOutline,
  GridOutline,
  IntakeOutline,
  LabelsOutline,
  LinkOutline,
  MembersOutline,
  ModuleOutline,
  PriorityMedium,
  RelatesToOutline,
  WorkItemsOutline,
} from "@makeplane/propel/icons";
import { BlockedIcon, BlockerIcon } from "@plane/blocks/icons";
import { Tooltip } from "@makeplane/propel/components/tooltip";
import { useTranslation } from "@plane/i18n";
import type { IIssueActivity } from "@plane/types";
import { renderFormattedDate, generateWorkItemLink } from "@plane/utils";
// helpers
import type { TActivityTranslate } from "@/components/issues/issue-detail/issue-activity/activity/actions/helpers/activity";
import {
  getLocalizedActivityStateValue,
  getLocalizedPriority,
  getRelationActivityContent,
  makeSlotToken,
  renderLocalizedTemplate,
} from "@/components/issues/issue-detail/issue-activity/activity/actions/helpers/activity";
import { useLabel } from "@/hooks/store/use-label";
import { useProjectState } from "@/hooks/store/use-project-state";
import { usePlatformOS } from "@/hooks/use-platform-os";
// types

export function IssueLink({ activity }: { activity: IIssueActivity }) {
  // router params
  const { workspaceSlug } = useParams();
  const { isMobile } = usePlatformOS();
  const { t } = useTranslation();

  const workItemLink = generateWorkItemLink({
    workspaceSlug: workspaceSlug?.toString() ?? activity.workspace_detail?.slug,
    projectId: activity?.project,
    issueId: activity?.issue,
    projectIdentifier: activity?.project_detail?.identifier,
    sequenceId: activity?.issue_detail?.sequence_id,
  });

  return (
    <Tooltip
      label={activity?.issue_detail ? activity.issue_detail.name : t("issue.activity.deleted_work_item")}
      layout="stacked"
      disabled={isMobile}
    >
      {activity?.issue_detail ? (
        <a
          aria-disabled={activity.issue === null}
          href={workItemLink}
          target={activity.issue === null ? "_self" : "_blank"}
          rel={activity.issue === null ? "" : "noopener noreferrer"}
          className="inline items-center gap-1 font-medium text-primary hover:underline"
        >
          <span className="whitespace-nowrap">{`${activity.project_detail.identifier}-${activity.issue_detail.sequence_id}`}</span>{" "}
          <span className="font-regular break-all">{activity.issue_detail?.name}</span>
        </a>
      ) : (
        <span className="inline-flex items-center gap-1 font-medium whitespace-nowrap text-primary">
          {t("work_item_activity.common.a_work_item")}
        </span>
      )}
    </Tooltip>
  );
}

function UserLink({ activity }: { activity: IIssueActivity }) {
  // router params
  const { workspaceSlug } = useParams();

  return (
    <a
      href={`/${workspaceSlug ?? activity.workspace_detail?.slug}/profile/${
        activity.new_identifier ?? activity.old_identifier
      }`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center font-medium text-primary hover:underline"
    >
      {activity.new_value && activity.new_value !== "" ? activity.new_value : activity.old_value}
    </a>
  );
}

const LocalizedActivityStateValue = observer(function LocalizedActivityStateValue({
  activity,
}: {
  activity: IIssueActivity;
}) {
  const { t } = useTranslation();
  const { getStateById, getIntakeStateById } = useProjectState();

  const stateValue = getLocalizedActivityStateValue({
    field: activity.field,
    projectId: activity.project,
    stateId: activity.new_identifier,
    rawValue: activity.new_value,
    getStateById: (stateId) => getStateById(stateId) ?? getIntakeStateById(stateId),
    t,
  });

  return <span className="font-medium break-all text-primary">{stateValue}</span>;
});

const LabelPill = observer(function LabelPill({ labelId, workspaceSlug }: { labelId: string; workspaceSlug: string }) {
  // store hooks
  const { workspaceLabels, fetchWorkspaceLabels } = useLabel();

  useEffect(() => {
    if (!workspaceLabels) fetchWorkspaceLabels(workspaceSlug);
  }, [fetchWorkspaceLabels, workspaceLabels, workspaceSlug]);

  return (
    <span
      className="h-1.5 w-1.5 flex-shrink-0 rounded-full"
      style={{
        backgroundColor: workspaceLabels?.find((l) => l.id === labelId)?.color ?? "#000000",
      }}
      aria-hidden="true"
    />
  );
});

const getInboxUserActivityMessage = (
  activity: IIssueActivity,
  showIssue: boolean,
  t: TActivityTranslate
): React.ReactNode => {
  const issueNode = <IssueLink activity={activity} />;
  switch (activity.verb) {
    case "-1":
      return showIssue
        ? renderLocalizedTemplate(
            t("work_item_activity.intake.activity.declined_with_issue", { issue: makeSlotToken("issue") }),
            { issue: issueNode }
          )
        : t("work_item_activity.intake.activity.declined");
    case "0":
      return showIssue
        ? renderLocalizedTemplate(
            t("work_item_activity.intake.activity.snoozed_with_issue", { issue: makeSlotToken("issue") }),
            { issue: issueNode }
          )
        : t("work_item_activity.intake.activity.snoozed");
    case "1":
      return showIssue
        ? renderLocalizedTemplate(
            t("work_item_activity.intake.activity.accepted_with_issue", { issue: makeSlotToken("issue") }),
            { issue: issueNode }
          )
        : t("work_item_activity.intake.activity.accepted");
    case "2":
      return showIssue
        ? renderLocalizedTemplate(
            t("work_item_activity.intake.activity.marked_duplicate_with_issue", { issue: makeSlotToken("issue") }),
            { issue: issueNode }
          )
        : t("work_item_activity.intake.activity.marked_duplicate");
    default:
      return showIssue
        ? renderLocalizedTemplate(
            t("work_item_activity.intake.activity.updated_status_with_issue", { issue: makeSlotToken("issue") }),
            { issue: issueNode }
          )
        : t("work_item_activity.intake.activity.updated_status");
  }
};

const activityDetails: {
  [key: string]: {
    message: (
      activity: IIssueActivity,
      showIssue: boolean,
      workspaceSlug: string,
      t: TActivityTranslate
    ) => React.ReactNode;
    icon: React.ReactNode;
  };
} = {
  assignees: {
    message: (activity, showIssue, _workspaceSlug, t) => {
      const assigneeNode = <UserLink activity={activity} />;
      const issueNode = <IssueLink activity={activity} />;
      if (activity.old_value === "") {
        return showIssue
          ? renderLocalizedTemplate(
              t("work_item_activity.issue_activity.assignee_added_with_issue", {
                assignee: makeSlotToken("assignee"),
                issue: makeSlotToken("issue"),
              }),
              { assignee: assigneeNode, issue: issueNode }
            )
          : renderLocalizedTemplate(
              t("work_item_activity.issue_activity.assignee_added", {
                assignee: makeSlotToken("assignee"),
              }),
              { assignee: assigneeNode }
            );
      }
      return showIssue
        ? renderLocalizedTemplate(
            t("work_item_activity.issue_activity.assignee_removed_with_issue", {
              assignee: makeSlotToken("assignee"),
              issue: makeSlotToken("issue"),
            }),
            { assignee: assigneeNode, issue: issueNode }
          )
        : renderLocalizedTemplate(
            t("work_item_activity.issue_activity.assignee_removed", {
              assignee: makeSlotToken("assignee"),
            }),
            { assignee: assigneeNode }
          );
    },
    icon: <MembersOutline width={12} height={12} className="text-secondary" aria-hidden="true" />,
  },
  archived_at: {
    message: (activity, _showIssue, _workspaceSlug, t) => {
      const issueNode = <IssueLink activity={activity} />;
      if (activity.new_value === "restore") {
        return renderLocalizedTemplate(
          t("work_item_activity.issue_activity.restored_with_issue", { issue: makeSlotToken("issue") }),
          { issue: issueNode }
        );
      }
      return renderLocalizedTemplate(
        t("work_item_activity.issue_activity.archived_with_issue", { issue: makeSlotToken("issue") }),
        { issue: issueNode }
      );
    },
    icon: <ArchiveOutline width={12} height={12} className="text-secondary" aria-hidden="true" />,
  },
  attachment: {
    message: (activity, showIssue, _workspaceSlug, t) => {
      const issueNode = <IssueLink activity={activity} />;
      if (activity.verb === "created") {
        return showIssue
          ? renderLocalizedTemplate(
              t("work_item_activity.issue_activity.attachment_uploaded_with_issue", {
                issue: makeSlotToken("issue"),
              }),
              { issue: issueNode }
            )
          : t("work_item_activity.issue_activity.attachment_uploaded");
      }
      return showIssue
        ? renderLocalizedTemplate(
            t("work_item_activity.issue_activity.attachment_removed_with_issue", {
              issue: makeSlotToken("issue"),
            }),
            { issue: issueNode }
          )
        : t("work_item_activity.issue_activity.attachment_removed");
    },
    icon: <AttachOutline width={12} height={12} className="text-secondary" aria-hidden="true" />,
  },
  description: {
    message: (activity, showIssue, _workspaceSlug, t) =>
      showIssue
        ? renderLocalizedTemplate(
            t("work_item_activity.issue_activity.description_updated_with_issue", {
              issue: makeSlotToken("issue"),
            }),
            { issue: <IssueLink activity={activity} /> }
          )
        : t("work_item_activity.issue_activity.description_updated"),
    icon: <ChatOutline width={12} height={12} className="text-secondary" aria-hidden="true" />,
  },
  estimate_point: {
    message: (activity, showIssue, _workspaceSlug, t) => {
      const issueNode = <IssueLink activity={activity} />;
      if (!activity.new_value) {
        return showIssue
          ? renderLocalizedTemplate(
              t("work_item_activity.issue_activity.estimate_removed_with_issue", {
                issue: makeSlotToken("issue"),
              }),
              { issue: issueNode }
            )
          : t("work_item_activity.issue_activity.estimate_removed");
      }
      return showIssue
        ? renderLocalizedTemplate(
            t("work_item_activity.issue_activity.estimate_set_with_issue", {
              value: activity.new_value,
              issue: makeSlotToken("issue"),
            }),
            { issue: issueNode }
          )
        : t("work_item_activity.issue_activity.estimate_set", { value: activity.new_value });
    },
    icon: <EstimateOutline width={12} height={12} className="text-secondary" aria-hidden="true" />,
  },
  issue: {
    message: (activity, _showIssue, _workspaceSlug, t) => {
      const issueNode = <IssueLink activity={activity} />;
      if (activity.verb === "created") {
        return renderLocalizedTemplate(
          t("work_item_activity.issue_activity.created_with_issue", { issue: makeSlotToken("issue") }),
          { issue: issueNode }
        );
      } else if (activity.verb === "converted") {
        return renderLocalizedTemplate(
          t("work_item_activity.issue_activity.converted_to_epic", { issue: makeSlotToken("issue") }),
          { issue: issueNode }
        );
      }
      return renderLocalizedTemplate(
        t("work_item_activity.issue_activity.deleted_with_issue", { issue: makeSlotToken("issue") }),
        { issue: issueNode }
      );
    },
    icon: <WorkItemsOutline width={12} height={12} className="text-secondary" aria-hidden="true" />,
  },
  epic: {
    message: (activity, _showIssue, _workspaceSlug, t) => {
      const issueNode = <IssueLink activity={activity} />;
      if (activity.verb === "created") {
        return renderLocalizedTemplate(
          t("work_item_activity.issue_activity.created_with_issue", { issue: makeSlotToken("issue") }),
          { issue: issueNode }
        );
      } else if (activity.verb === "converted") {
        return renderLocalizedTemplate(
          t("work_item_activity.issue_activity.converted_to_work_item", { issue: makeSlotToken("issue") }),
          { issue: issueNode }
        );
      }
      return renderLocalizedTemplate(
        t("work_item_activity.issue_activity.deleted_with_issue", { issue: makeSlotToken("issue") }),
        { issue: issueNode }
      );
    },
    icon: <EpicOutline width={12} height={12} className="text-secondary" aria-hidden="true" />,
  },
  labels: {
    message: (activity, showIssue, workspaceSlug, t) => {
      const issueNode = <IssueLink activity={activity} />;
      if (activity.old_value === "") {
        const labelNode = (
          <span className="inline-flex items-center gap-2 rounded-full border border-strong px-2 py-0.5 text-caption-sm-regular">
            <LabelPill labelId={activity.new_identifier ?? ""} workspaceSlug={workspaceSlug} />
            <span className="line-clamp-1 flex-shrink font-medium break-all text-primary">{activity.new_value}</span>
          </span>
        );
        return (
          <span className="overflow-hidden">
            {showIssue
              ? renderLocalizedTemplate(
                  t("work_item_activity.issue_activity.label_added_with_issue", {
                    label: makeSlotToken("label"),
                    issue: makeSlotToken("issue"),
                  }),
                  { label: labelNode, issue: issueNode }
                )
              : renderLocalizedTemplate(
                  t("work_item_activity.issue_activity.label_added", { label: makeSlotToken("label") }),
                  { label: labelNode }
                )}
          </span>
        );
      }
      const labelNode = (
        <span className="inline-flex items-center gap-2 rounded-full border border-strong px-2 py-0.5 text-caption-sm-regular">
          <LabelPill labelId={activity.old_identifier ?? ""} workspaceSlug={workspaceSlug} />
          <span className="line-clamp-1 flex-shrink font-medium break-all text-primary">{activity.old_value}</span>
        </span>
      );
      return showIssue
        ? renderLocalizedTemplate(
            t("work_item_activity.issue_activity.label_removed_with_issue", {
              label: makeSlotToken("label"),
              issue: makeSlotToken("issue"),
            }),
            { label: labelNode, issue: issueNode }
          )
        : renderLocalizedTemplate(
            t("work_item_activity.issue_activity.label_removed", { label: makeSlotToken("label") }),
            { label: labelNode }
          );
    },
    icon: <LabelsOutline width={12} height={12} className="text-secondary" aria-hidden="true" />,
  },
  link: {
    message: (activity, showIssue, _workspaceSlug, t) => {
      const issueNode = <IssueLink activity={activity} />;
      const linkHref = activity.verb === "created" ? `${activity.new_value}` : `${activity.old_value}`;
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
      if (activity.verb === "created") {
        return showIssue
          ? renderLocalizedTemplate(
              t("work_item_activity.issue_activity.link_added_with_issue", {
                link: makeSlotToken("link"),
                issue: makeSlotToken("issue"),
              }),
              { link: linkNode, issue: issueNode }
            )
          : renderLocalizedTemplate(
              t("work_item_activity.issue_activity.link_added", { link: makeSlotToken("link") }),
              { link: linkNode }
            );
      } else if (activity.verb === "updated") {
        return showIssue
          ? renderLocalizedTemplate(
              t("work_item_activity.issue_activity.link_updated_with_issue", {
                link: makeSlotToken("link"),
                issue: makeSlotToken("issue"),
              }),
              { link: linkNode, issue: issueNode }
            )
          : renderLocalizedTemplate(
              t("work_item_activity.issue_activity.link_updated", { link: makeSlotToken("link") }),
              { link: linkNode }
            );
      }
      return showIssue
        ? renderLocalizedTemplate(
            t("work_item_activity.issue_activity.link_removed_with_issue", {
              link: makeSlotToken("link"),
              issue: makeSlotToken("issue"),
            }),
            { link: linkNode, issue: issueNode }
          )
        : renderLocalizedTemplate(
            t("work_item_activity.issue_activity.link_removed", { link: makeSlotToken("link") }),
            { link: linkNode }
          );
    },
    icon: <LinkOutline width={12} height={12} className="text-secondary" aria-hidden="true" />,
  },
  cycles: {
    message: (activity, showIssue, workspaceSlug, t) => {
      const cycleLink = (identifier: string | null | undefined, value: string | null | undefined) => (
        <a
          href={`/${workspaceSlug}/projects/${activity.project}/cycles/${identifier}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline items-center gap-1 font-medium text-primary hover:underline"
        >
          <span className="break-all">{value}</span>
        </a>
      );
      if (activity.verb === "created") {
        return renderLocalizedTemplate(
          t("work_item_activity.issue_activity.cycle_added", {
            issue: makeSlotToken("issue"),
            cycle: makeSlotToken("cycle"),
          }),
          {
            issue: showIssue ? <IssueLink activity={activity} /> : t("work_item_activity.common.this_work_item"),
            cycle: cycleLink(activity.new_identifier, activity.new_value),
          }
        );
      } else if (activity.verb === "updated") {
        return renderLocalizedTemplate(
          t("work_item_activity.issue_activity.cycle_set", { cycle: makeSlotToken("cycle") }),
          { cycle: cycleLink(activity.new_identifier, activity.new_value) }
        );
      }
      return renderLocalizedTemplate(
        t("work_item_activity.issue_activity.cycle_removed", {
          issue: makeSlotToken("issue"),
          cycle: makeSlotToken("cycle"),
        }),
        {
          issue: <IssueLink activity={activity} />,
          cycle: cycleLink(activity.old_identifier, activity.old_value),
        }
      );
    },
    icon: <CyclesOutline height={12} width={12} className="text-secondary" aria-hidden="true" />,
  },
  modules: {
    message: (activity, showIssue, workspaceSlug, t) => {
      const moduleLink = (identifier: string | null | undefined, value: string | null | undefined) => (
        <a
          href={`/${workspaceSlug}/projects/${activity.project}/modules/${identifier}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline items-center gap-1 font-medium text-primary hover:underline"
        >
          <span className="break-all">{value}</span>
        </a>
      );
      if (activity.verb === "created") {
        return renderLocalizedTemplate(
          t("work_item_activity.issue_activity.module_added", {
            issue: makeSlotToken("issue"),
            module: makeSlotToken("module"),
          }),
          {
            issue: showIssue ? <IssueLink activity={activity} /> : t("work_item_activity.common.this_work_item"),
            module: moduleLink(activity.new_identifier, activity.new_value),
          }
        );
      } else if (activity.verb === "updated") {
        return renderLocalizedTemplate(
          t("work_item_activity.issue_activity.module_set", { module: makeSlotToken("module") }),
          { module: moduleLink(activity.new_identifier, activity.new_value) }
        );
      }
      return renderLocalizedTemplate(
        t("work_item_activity.issue_activity.module_removed", {
          issue: makeSlotToken("issue"),
          module: makeSlotToken("module"),
        }),
        {
          issue: <IssueLink activity={activity} />,
          module: moduleLink(activity.old_identifier, activity.old_value),
        }
      );
    },
    icon: <ModuleOutline className="h-3 w-3 !text-secondary" aria-hidden="true" />,
  },
  name: {
    message: (activity, showIssue, _workspaceSlug, t) => {
      const valueNode = <span className="break-all">{activity.new_value}</span>;
      return showIssue
        ? renderLocalizedTemplate(
            t("work_item_activity.issue_activity.title_set_with_issue", {
              value: makeSlotToken("value"),
              issue: makeSlotToken("issue"),
            }),
            { value: valueNode, issue: <IssueLink activity={activity} /> }
          )
        : renderLocalizedTemplate(t("work_item_activity.issue_activity.title_set", { value: makeSlotToken("value") }), {
            value: valueNode,
          });
    },
    icon: <ChatOutline width={12} height={12} className="text-secondary" aria-hidden="true" />,
  },
  parent: {
    message: (activity, showIssue, _workspaceSlug, t) => {
      const issueNode = <IssueLink activity={activity} />;
      if (!activity.new_value) {
        const valueNode = <span className="font-medium whitespace-nowrap text-primary">{activity.old_value}</span>;
        return showIssue
          ? renderLocalizedTemplate(
              t("work_item_activity.issue_activity.parent_removed_with_issue", {
                value: makeSlotToken("value"),
                issue: makeSlotToken("issue"),
              }),
              { value: valueNode, issue: issueNode }
            )
          : renderLocalizedTemplate(
              t("work_item_activity.issue_activity.parent_removed", { value: makeSlotToken("value") }),
              { value: valueNode }
            );
      }
      const valueNode = <span className="font-medium whitespace-nowrap text-primary">{activity.new_value}</span>;
      return showIssue
        ? renderLocalizedTemplate(
            t("work_item_activity.issue_activity.parent_set_with_issue", {
              value: makeSlotToken("value"),
              issue: makeSlotToken("issue"),
            }),
            { value: valueNode, issue: issueNode }
          )
        : renderLocalizedTemplate(
            t("work_item_activity.issue_activity.parent_set", { value: makeSlotToken("value") }),
            { value: valueNode }
          );
    },
    icon: <MembersOutline className="h-3 w-3 !text-secondary" aria-hidden="true" />,
  },
  priority: {
    message: (activity, showIssue, _workspaceSlug, t) => {
      const valueNode = <span className="font-medium text-primary">{getLocalizedPriority(activity.new_value, t)}</span>;
      return showIssue
        ? renderLocalizedTemplate(
            t("work_item_activity.issue_activity.priority_set_with_issue", {
              value: makeSlotToken("value"),
              issue: makeSlotToken("issue"),
            }),
            { value: valueNode, issue: <IssueLink activity={activity} /> }
          )
        : renderLocalizedTemplate(
            t("work_item_activity.issue_activity.priority_set", { value: makeSlotToken("value") }),
            { value: valueNode }
          );
    },
    icon: <PriorityMedium width={12} height={12} className="text-secondary" aria-hidden="true" />,
  },
  relates_to: {
    message: (activity, showIssue, _workspaceSlug, t) => {
      const targetValue = activity.old_value === "" ? activity.new_value : activity.old_value;
      return getRelationActivityContent(activity, t, {
        issueNode: showIssue ? <IssueLink activity={activity} /> : t("work_item_activity.common.this_work_item"),
        targetNode: targetValue ? (
          <span className="font-medium whitespace-nowrap text-primary">{targetValue}</span>
        ) : undefined,
      });
    },
    icon: <RelatesToOutline height="12" width="12" className="text-secondary" />,
  },
  blocking: {
    message: (activity, showIssue, _workspaceSlug, t) => {
      const targetValue = activity.old_value === "" ? activity.new_value : activity.old_value;
      return getRelationActivityContent(activity, t, {
        issueNode: showIssue ? <IssueLink activity={activity} /> : t("work_item_activity.common.this_work_item"),
        targetNode: targetValue ? (
          <span className="font-medium whitespace-nowrap text-primary">{targetValue}</span>
        ) : undefined,
      });
    },
    icon: <BlockerIcon height="12" width="12" className="text-secondary" />,
  },
  blocked_by: {
    message: (activity, showIssue, _workspaceSlug, t) => {
      const targetValue = activity.old_value === "" ? activity.new_value : activity.old_value;
      return getRelationActivityContent(activity, t, {
        issueNode: showIssue ? <IssueLink activity={activity} /> : t("work_item_activity.common.this_work_item"),
        targetNode: targetValue ? (
          <span className="font-medium whitespace-nowrap text-primary">{targetValue}</span>
        ) : undefined,
      });
    },
    icon: <BlockedIcon height="12" width="12" className="text-secondary" />,
  },
  duplicate: {
    message: (activity, showIssue, _workspaceSlug, t) => {
      const targetValue = activity.old_value === "" ? activity.new_value : activity.old_value;
      return getRelationActivityContent(activity, t, {
        issueNode: showIssue ? <IssueLink activity={activity} /> : t("work_item_activity.common.this_work_item"),
        targetNode: targetValue ? (
          <span className="font-medium whitespace-nowrap text-primary">{targetValue}</span>
        ) : undefined,
      });
    },
    icon: <DuplicateOfOutline width={12} height={12} className="text-secondary" />,
  },
  state: {
    message: (activity, showIssue, _workspaceSlug, t) => {
      const valueNode = <LocalizedActivityStateValue activity={activity} />;
      return showIssue
        ? renderLocalizedTemplate(
            t("work_item_activity.issue_activity.state_set_with_issue", {
              value: makeSlotToken("value"),
              issue: makeSlotToken("issue"),
            }),
            { value: valueNode, issue: <IssueLink activity={activity} /> }
          )
        : renderLocalizedTemplate(t("work_item_activity.issue_activity.state_set", { value: makeSlotToken("value") }), {
            value: valueNode,
          });
    },
    icon: <GridOutline width={12} height={12} className="text-secondary" aria-hidden="true" />,
  },
  start_date: {
    message: (activity, showIssue, _workspaceSlug, t) => {
      const issueNode = <IssueLink activity={activity} />;
      if (!activity.new_value) {
        return showIssue
          ? renderLocalizedTemplate(
              t("work_item_activity.issue_activity.start_date_removed_with_issue", {
                issue: makeSlotToken("issue"),
              }),
              { issue: issueNode }
            )
          : t("work_item_activity.issue_activity.start_date_removed");
      }
      const dateNode = (
        <span className="font-medium whitespace-nowrap text-primary">{renderFormattedDate(activity.new_value)}</span>
      );
      return showIssue
        ? renderLocalizedTemplate(
            t("work_item_activity.issue_activity.start_date_set_with_issue", {
              date: makeSlotToken("date"),
              issue: makeSlotToken("issue"),
            }),
            { date: dateNode, issue: issueNode }
          )
        : renderLocalizedTemplate(
            t("work_item_activity.issue_activity.start_date_set", { date: makeSlotToken("date") }),
            { date: dateNode }
          );
    },
    icon: <CalendarOutline width={12} height={12} className="text-secondary" aria-hidden="true" />,
  },
  target_date: {
    message: (activity, showIssue, _workspaceSlug, t) => {
      const issueNode = <IssueLink activity={activity} />;
      if (!activity.new_value) {
        return showIssue
          ? renderLocalizedTemplate(
              t("work_item_activity.issue_activity.target_date_removed_with_issue", {
                issue: makeSlotToken("issue"),
              }),
              { issue: issueNode }
            )
          : t("work_item_activity.issue_activity.target_date_removed");
      }
      const dateNode = (
        <span className="font-medium whitespace-nowrap text-primary">{renderFormattedDate(activity.new_value)}</span>
      );
      return showIssue
        ? renderLocalizedTemplate(
            t("work_item_activity.issue_activity.target_date_set_with_issue", {
              date: makeSlotToken("date"),
              issue: makeSlotToken("issue"),
            }),
            { date: dateNode, issue: issueNode }
          )
        : renderLocalizedTemplate(
            t("work_item_activity.issue_activity.target_date_set", { date: makeSlotToken("date") }),
            { date: dateNode }
          );
    },
    icon: <CalendarOutline width={12} height={12} className="text-secondary" aria-hidden="true" />,
  },
  inbox: {
    message: (activity, showIssue, _workspaceSlug, t) => getInboxUserActivityMessage(activity, showIssue, t),
    icon: <IntakeOutline className="size-3 text-secondary" aria-hidden="true" />,
  },
};

export function ActivityIcon({ activity }: { activity: IIssueActivity }) {
  return <>{activityDetails[activity.field as keyof typeof activityDetails]?.icon}</>;
}

type ActivityMessageProps = {
  activity: IIssueActivity;
  showIssue?: boolean;
};

export function ActivityMessage({ activity, showIssue = false }: ActivityMessageProps) {
  // router params
  const { workspaceSlug } = useParams();
  const { t } = useTranslation();
  const activityField = activity.field ?? "issue";

  return (
    <>
      {activityDetails[activityField as keyof typeof activityDetails]?.message(
        activity,
        showIssue,
        workspaceSlug ? workspaceSlug.toString() : (activity.workspace_detail?.slug ?? ""),
        t
      )}
    </>
  );
}
