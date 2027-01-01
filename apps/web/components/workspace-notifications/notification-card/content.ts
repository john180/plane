/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TTranslationKeys, TTranslationStore } from "@plane/i18n";
import {
  getLocalizedActivityStateValue,
  getLocalizedActivityVerb,
} from "@/components/issues/issue-detail/issue-activity/activity/actions/helpers/activity";
import type {
  TNotificationContentMap,
  TNotificationFieldData,
} from "@/components/workspace-notifications/sidebar/notification-card/content.helper";

// Additional notification content map for CE (empty - EE extends this)
export const ADDITIONAL_NOTIFICATION_CONTENT_MAP: TNotificationContentMap = {};

export const NOTIFICATION_FIELD_KEYS: Record<string, TTranslationKeys> = {
  priority: "work_item_activity.notification.fields.priority",
  state: "work_item_activity.notification.fields.state",
  name: "work_item_activity.notification.fields.name",
  description: "work_item_activity.notification.fields.description",
  estimate_point: "work_item_activity.notification.fields.estimate_point",
  estimate_time: "work_item_activity.notification.fields.estimate_time",
  attachment: "work_item_activity.notification.fields.attachment",
  link: "work_item_activity.notification.fields.link",
  cycle: "work_item_activity.notification.fields.cycle",
  cycles: "work_item_activity.notification.fields.cycles",
  module: "work_item_activity.notification.fields.module",
  modules: "work_item_activity.notification.fields.modules",
  issue: "work_item_activity.notification.fields.issue",
  sub_issue: "work_item_activity.notification.fields.sub_issue",
  blocking: "work_item_activity.notification.fields.blocking",
  blocked_by: "work_item_activity.notification.fields.blocked_by",
  inbox: "work_item_activity.notification.fields.inbox",
  intake: "work_item_activity.notification.fields.inbox",
};

const INTAKE_STATUS_KEYS: Record<string, TTranslationKeys> = {
  pending: "inbox_issue.status.pending.title",
  rejected: "inbox_issue.status.declined.title",
  declined: "inbox_issue.status.declined.title",
  snoozed: "inbox_issue.status.snoozed.title",
  accepted: "inbox_issue.status.accepted.title",
  duplicate: "inbox_issue.status.duplicate.title",
};

export const getLocalizedNotificationField = (
  notificationField: string | undefined,
  t: TTranslationStore["t"]
): string => {
  if (!notificationField) return t("work_item_activity.common.unknown_field");
  const fieldKey = NOTIFICATION_FIELD_KEYS[notificationField];
  return fieldKey ? t(fieldKey) : t("work_item_activity.common.unknown_field");
};

export const getLocalizedIntakeStatus = (
  rawStatus: string | undefined,
  t: TTranslationStore["t"]
): string | undefined => {
  const cleaned = resolveNotificationValue(rawStatus, { treatPythonNoneAsEmpty: true });
  if (!cleaned) return undefined;
  const statusKey = INTAKE_STATUS_KEYS[cleaned.trim().toLowerCase()];
  return statusKey ? t(statusKey) : cleaned;
};

/**
 * Resolves a notification activity value while distinguishing Python's `str(None)`
 * serialization artifact from genuine user-authored text literally named `"None"`.
 */
export const resolveNotificationValue = (
  rawValue: string | null | undefined,
  options?: {
    treatPythonNoneAsEmpty?: boolean;
    identifier?: string | null;
    verb?: string | undefined;
  }
): string | undefined => {
  if (rawValue === undefined || rawValue === null) return undefined;
  if (rawValue.trim() === "") return undefined;

  if (rawValue === "None") {
    const normalizedVerb = options?.verb?.trim().toLowerCase();
    const isRemovalVerb = normalizedVerb === "deleted" || normalizedVerb === "removed";
    if (options?.treatPythonNoneAsEmpty || options?.identifier === null || isRemovalVerb) {
      return undefined;
    }
  }

  return rawValue;
};

/**
 * Isolated state value formatter to stay compatible with #34's state source/snapshot handling
 * without introducing English lookup tables or extra requests.
 */
export const formatNotificationStateValue = (fieldData: TNotificationFieldData): string | undefined => {
  const cleanValue = resolveNotificationValue(fieldData.newValue, {
    identifier: fieldData.newIdentifier,
    verb: fieldData.verb,
  });
  if (!cleanValue) return undefined;
  if (fieldData.t && fieldData.getStateById) {
    return getLocalizedActivityStateValue({
      field: fieldData.field,
      projectId: fieldData.projectId,
      stateId: fieldData.newIdentifier,
      rawValue: cleanValue,
      getStateById: fieldData.getStateById,
      t: fieldData.t,
    });
  }
  return cleanValue;
};

// Fallback action renderer for fields not in the map (preserved for EE compatibility)
export const renderAdditionalAction = (
  notificationField: string,
  verb: string | undefined,
  t: TTranslationStore["t"]
) => {
  const localizedField = getLocalizedNotificationField(notificationField, t);
  if (["comment", "archived_at"].includes(notificationField)) {
    return localizedField;
  }
  return t("work_item_activity.notification.fallback_action", {
    verb: getLocalizedActivityVerb(verb, t),
    field: localizedField,
  });
};

// Fallback value renderer for fields not in the map (preserved for EE compatibility)
export const renderAdditionalValue = (
  _notificationField: string | undefined,
  newValue: string | undefined,
  _oldValue: string | undefined
) => newValue;

export const shouldShowConnector = (notificationField: string | undefined) =>
  !["comment", "archived_at", "None", "assignees", "labels", "start_date", "target_date", "parent"].includes(
    notificationField || ""
  );

export const shouldRender = (_notificationField: string | undefined, verb: string | undefined) => verb !== "deleted";
