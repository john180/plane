/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { FC, ReactNode } from "react";
import {
  AlignLeftOutline,
  ArchiveOutline,
  AttachOutline,
  ClockOutline,
  CyclesOutline,
  DocumentationOutline,
  DueDateOutline,
  EstimateOutline,
  GitBranchOutline,
  GlobeOutline,
  GridOutline,
  HashOutline,
  HierarchyOutline,
  InboxOutline,
  IntakeOutline,
  LabelsOutline,
  LinkOutline,
  MembersOutline,
  ModuleOutline,
  PriorityOutline,
  RefreshOutline,
  StartDateOutline,
  StateOutline,
  SubscribeOutline,
  TextOutline,
  TimeTrackingOutline,
  ToDoOutline,
  WorkItemsOutline,
} from "@makeplane/propel/icons";
// components

import type { TActivityTranslate } from "@/components/issues/issue-detail/issue-activity/activity/actions/helpers/activity";
import {
  getLocalizedActivityVerb,
  getLocalizedPriority,
  makeSlotToken,
  renderLocalizedTemplate,
} from "@/components/issues/issue-detail/issue-activity/activity/actions/helpers/activity";
import { store } from "@/lib/store-context";
import type { TProjectActivity } from "@plane/types";

type ActivityIconMap = {
  [key: string]: FC<{ className?: string }>;
};
export const iconsMap: ActivityIconMap = {
  priority: PriorityOutline,
  archived_at: ArchiveOutline,
  restored: RefreshOutline,
  link: LinkOutline,
  start_date: StartDateOutline,
  target_date: DueDateOutline,
  label: LabelsOutline,
  inbox: InboxOutline,
  description: AlignLeftOutline,
  assignee: MembersOutline,
  attachment: AttachOutline,
  name: TextOutline,
  state: StateOutline,
  estimate: EstimateOutline,
  cycle: CyclesOutline,
  module: ModuleOutline,
  page: DocumentationOutline,
  network: GlobeOutline,
  identifier: HashOutline,
  timezone: ClockOutline,
  is_project_updates_enabled: SubscribeOutline,
  is_epic_enabled: GridOutline,
  is_workflow_enabled: GitBranchOutline,
  is_time_tracking_enabled: TimeTrackingOutline,
  is_issue_type_enabled: ToDoOutline,
  default: HierarchyOutline,
  module_view: ModuleOutline,
  cycle_view: CyclesOutline,
  issue_views_view: WorkItemsOutline,
  page_view: DocumentationOutline,
  intake_view: IntakeOutline,
};

const PROJECT_FEATURE_KEYS: Record<string, string> = {
  module_view: "work_item_activity.project_activity.features.module_view",
  cycle_view: "work_item_activity.project_activity.features.cycle_view",
  issue_views_view: "work_item_activity.project_activity.features.issue_views_view",
  page_view: "work_item_activity.project_activity.features.page_view",
  intake_view: "work_item_activity.project_activity.features.intake_view",
  is_project_updates_enabled: "work_item_activity.project_activity.features.project_updates",
  is_epic_enabled: "work_item_activity.project_activity.features.epics",
  is_workflow_enabled: "work_item_activity.project_activity.features.custom_workflow",
  is_time_tracking_enabled: "work_item_activity.project_activity.features.time_tracking",
  is_issue_type_enabled: "work_item_activity.project_activity.features.work_item_types",
};

const renderFeatureToggleMessage = (value: string | undefined, feature: string, t: TActivityTranslate) => {
  if (value === "true") return t("work_item_activity.project_activity.feature_enabled", { feature });
  if (value === "false") return t("work_item_activity.project_activity.feature_disabled", { feature });
  return t("work_item_activity.project_activity.feature_updated", { feature });
};

export const messages = (
  activity: TProjectActivity,
  t: TActivityTranslate
): { message: string | ReactNode; customUserName?: string } => {
  const activityType = activity.field;
  const newValue = activity.new_value;
  const oldValue = activity.old_value;
  const verb = activity.verb;
  const workspaceDetail = store.workspaceRoot.getWorkspaceById(activity.workspace);

  switch (activityType) {
    case "priority":
      return {
        message: renderLocalizedTemplate(
          t("work_item_activity.project_activity.priority_set", { value: makeSlotToken("value") }),
          {
            value: <span className="font-medium text-primary">{getLocalizedPriority(newValue, t)}</span>,
          }
        ),
      };
    case "archived_at":
      return {
        message:
          newValue === "restore"
            ? t("work_item_activity.project_activity.restored")
            : t("work_item_activity.project_activity.archived"),
        customUserName: newValue === "archive" ? "Plane" : undefined,
      };
    case "name":
      return {
        message: renderLocalizedTemplate(
          t("work_item_activity.project_activity.renamed", { value: makeSlotToken("value") }),
          {
            value: <span className="font-medium text-primary">{newValue}</span>,
          }
        ),
      };
    case "description":
      return {
        message: newValue
          ? t("work_item_activity.project_activity.description_updated")
          : t("work_item_activity.project_activity.description_removed"),
      };
    case "start_date":
      return {
        message: newValue
          ? renderLocalizedTemplate(
              t("work_item_activity.project_activity.start_date_set", { value: makeSlotToken("value") }),
              { value: <span className="font-medium text-primary">{newValue}</span> }
            )
          : t("work_item_activity.project_activity.start_date_removed"),
      };
    case "target_date":
      return {
        message: newValue
          ? renderLocalizedTemplate(
              t("work_item_activity.project_activity.target_date_set", { value: makeSlotToken("value") }),
              { value: <span className="font-medium text-primary">{newValue}</span> }
            )
          : t("work_item_activity.project_activity.target_date_removed"),
      };
    case "state":
      return {
        message: renderLocalizedTemplate(
          t("work_item_activity.project_activity.state_set", { value: makeSlotToken("value") }),
          { value: <span className="font-medium text-primary">{newValue || t("none")}</span> }
        ),
      };
    case "estimate":
      return {
        message: newValue
          ? renderLocalizedTemplate(
              t("work_item_activity.project_activity.estimate_set", { value: makeSlotToken("value") }),
              { value: <span className="font-medium text-primary">{newValue}</span> }
            )
          : oldValue
            ? renderLocalizedTemplate(
                t("work_item_activity.project_activity.estimate_removed_value", { value: makeSlotToken("value") }),
                { value: <span className="font-medium text-primary">{oldValue}</span> }
              )
            : t("work_item_activity.project_activity.estimate_removed"),
      };
    case "cycles": {
      const isRemoved = verb === "removed";
      const cycleNode = !isRemoved ? (
        <a
          href={`/${workspaceDetail?.slug}/projects/${activity.project}/cycles/${activity.new_identifier}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex font-medium text-primary"
        >
          {activity.new_value || t("work_item_activity.common.unknown_cycle")}
        </a>
      ) : (
        <span className="font-medium text-primary">
          {activity.old_value || t("work_item_activity.common.unknown_cycle")}
        </span>
      );
      const template = isRemoved
        ? t("work_item_activity.project_activity.cycle_removed", { cycle: makeSlotToken("cycle") })
        : verb === "updated"
          ? t("work_item_activity.project_activity.cycle_updated", { cycle: makeSlotToken("cycle") })
          : t("work_item_activity.project_activity.cycle_added", { cycle: makeSlotToken("cycle") });
      return {
        message: renderLocalizedTemplate(template, { cycle: cycleNode }),
      };
    }
    case "modules": {
      const isRemoved = verb === "removed";
      const moduleNode = (
        <span className="font-medium text-primary">
          {(isRemoved ? oldValue : newValue) || t("work_item_activity.common.unknown_module")}
        </span>
      );
      const template = isRemoved
        ? t("work_item_activity.project_activity.module_removed", { module: makeSlotToken("module") })
        : verb === "updated"
          ? t("work_item_activity.project_activity.module_updated", { module: makeSlotToken("module") })
          : t("work_item_activity.project_activity.module_added", { module: makeSlotToken("module") });
      return {
        message: renderLocalizedTemplate(template, { module: moduleNode }),
      };
    }
    case "labels": {
      const isRemoved = verb === "removed" || verb === "deleted";
      const labelNode = (
        <span className="font-medium text-primary">
          {newValue || oldValue || t("work_item_activity.common.untitled_label")}
        </span>
      );
      const template = isRemoved
        ? t("work_item_activity.project_activity.label_removed", { label: makeSlotToken("label") })
        : verb === "updated"
          ? t("work_item_activity.project_activity.label_updated", { label: makeSlotToken("label") })
          : t("work_item_activity.project_activity.label_added", { label: makeSlotToken("label") });
      return {
        message: renderLocalizedTemplate(template, { label: labelNode }),
      };
    }
    case "inbox":
      return {
        message: newValue
          ? t("work_item_activity.project_activity.intake_enabled")
          : t("work_item_activity.project_activity.intake_disabled"),
      };
    case "page": {
      const pageNode = (
        <span className="font-medium text-primary">
          {newValue || oldValue || t("work_item_activity.common.untitled_page")}
        </span>
      );
      const template = newValue
        ? t("work_item_activity.project_activity.page_created", { page: makeSlotToken("page") })
        : t("work_item_activity.project_activity.page_removed", { page: makeSlotToken("page") });
      return {
        message: renderLocalizedTemplate(template, { page: pageNode }),
      };
    }
    case "network":
      return {
        message: newValue
          ? t("work_item_activity.project_activity.network_enabled")
          : t("work_item_activity.project_activity.network_disabled"),
      };
    case "identifier":
      return {
        message: renderLocalizedTemplate(
          t("work_item_activity.project_activity.identifier_updated", { value: makeSlotToken("value") }),
          { value: <span className="font-medium text-primary">{newValue || t("none")}</span> }
        ),
      };
    case "timezone":
      return {
        message: renderLocalizedTemplate(
          t("work_item_activity.project_activity.timezone_changed", { value: makeSlotToken("value") }),
          {
            value: (
              <span className="font-medium text-primary">
                {newValue || t("work_item_activity.common.default_value")}
              </span>
            ),
          }
        ),
      };
    case "module_view":
    case "cycle_view":
    case "issue_views_view":
    case "page_view":
    case "intake_view":
    case "is_project_updates_enabled":
    case "is_epic_enabled":
    case "is_workflow_enabled":
    case "is_time_tracking_enabled":
    case "is_issue_type_enabled": {
      const featureKey = PROJECT_FEATURE_KEYS[activityType];
      const featureLabel = featureKey ? t(featureKey) : t("work_item_activity.common.unknown_field");
      return {
        message: renderFeatureToggleMessage(newValue, featureLabel, t),
      };
    }
    default:
      return {
        message: t("work_item_activity.project_activity.fallback_action", {
          verb: getLocalizedActivityVerb(verb, t),
          field: t("work_item_activity.common.unknown_field"),
        }),
      };
  }
};
