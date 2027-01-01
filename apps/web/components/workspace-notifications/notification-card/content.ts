/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TTranslationStore } from "@plane/i18n";
import { getLocalizedActivityVerb } from "@/components/issues/issue-detail/issue-activity/activity/actions/helpers/activity";
import type { TNotificationContentMap } from "@/components/workspace-notifications/sidebar/notification-card/content.helper";

// Additional notification content map for CE (empty - EE extends this)
export const ADDITIONAL_NOTIFICATION_CONTENT_MAP: TNotificationContentMap = {};

const NOTIFICATION_FIELD_KEYS: Record<string, string> = {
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
};

// Fallback action renderer for fields not in the map
export const renderAdditionalAction = (
  notificationField: string,
  verb: string | undefined,
  t: TTranslationStore["t"]
) => {
  const fieldKey = NOTIFICATION_FIELD_KEYS[notificationField];
  const localizedField = fieldKey ? t(fieldKey) : t("work_item_activity.common.unknown_field");
  if (["comment", "archived_at"].includes(notificationField)) {
    return localizedField;
  }
  return t("work_item_activity.notification.fallback_action", {
    verb: getLocalizedActivityVerb(verb, t),
    field: localizedField,
  });
};

// Fallback value renderer for fields not in the map
export const renderAdditionalValue = (
  _notificationField: string | undefined,
  newValue: string | undefined,
  _oldValue: string | undefined
) => newValue;

export const shouldShowConnector = (notificationField: string | undefined) =>
  !["comment", "archived_at", "None", "assignees", "labels", "start_date", "target_date", "parent"].includes(
    notificationField || ""
  );

export const shouldRender = (notificationField: string | undefined, verb: string | undefined) => verb !== "deleted";
