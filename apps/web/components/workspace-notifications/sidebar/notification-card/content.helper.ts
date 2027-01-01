/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { ReactNode } from "react";
// plane imports
import type { TTranslationStore } from "@plane/i18n";
import { renderFormattedDate, sanitizeCommentForNotification, stripAndTruncateHTML } from "@plane/utils";
// helpers
import {
  getLocalizedActivityStateValue,
  getLocalizedPriority,
} from "@/components/issues/issue-detail/issue-activity/activity/actions/helpers/activity";
import type { TActivityStateRecord } from "@/components/issues/issue-detail/issue-activity/activity/actions/helpers/activity";
import { formatTimeEstimateValue } from "@/helpers/display-format-i18n.helper";
import { ADDITIONAL_NOTIFICATION_CONTENT_MAP } from "../../notification-card/content";

// Types
export type TNotificationFieldData = {
  field: string | undefined;
  newValue: string | undefined;
  oldValue: string | undefined;
  verb: string | undefined;
  newIdentifier?: string | null;
  oldIdentifier?: string | null;
  projectId?: string;
  getStateById?: (stateId: string) => TActivityStateRecord | undefined;
  t?: TTranslationStore["t"];
};

export type TNotificationContentDetails = {
  action?: ReactNode;
  value?: ReactNode;
  showConnector?: boolean;
};

export type TNotificationContentHandler = (data: TNotificationFieldData) => TNotificationContentDetails | null;

export type TNotificationContentMap = {
  [key: string]: TNotificationContentHandler;
};

// Base notification content map for core fields
export const BASE_NOTIFICATION_CONTENT_MAP: TNotificationContentMap = {
  duplicate: ({ verb, t }) => ({
    action:
      verb === "created"
        ? t?.("work_item_activity.notification.duplicate_marked")
        : t?.("work_item_activity.notification.duplicate_unmarked"),
    value: null,
    showConnector: false,
  }),
  assignees: ({ newValue, oldValue, t }) => ({
    action:
      newValue !== ""
        ? t?.("work_item_activity.notification.assignee_added")
        : t?.("work_item_activity.notification.assignee_removed"),
    value: newValue !== "" ? newValue : oldValue,
    showConnector: false,
  }),
  start_date: ({ newValue, t }) => ({
    action:
      newValue !== ""
        ? t?.("work_item_activity.notification.start_date_set")
        : t?.("work_item_activity.notification.start_date_removed"),
    value: renderFormattedDate(newValue),
    showConnector: false,
  }),
  target_date: ({ newValue, t }) => ({
    action:
      newValue !== ""
        ? t?.("work_item_activity.notification.target_date_set")
        : t?.("work_item_activity.notification.target_date_removed"),
    value: renderFormattedDate(newValue),
    showConnector: false,
  }),
  labels: ({ newValue, oldValue, t }) => ({
    action:
      newValue !== ""
        ? t?.("work_item_activity.notification.label_added")
        : t?.("work_item_activity.notification.label_removed"),
    value: newValue !== "" ? newValue : oldValue,
    showConnector: false,
  }),
  parent: ({ newValue, oldValue, t }) => ({
    action:
      newValue !== ""
        ? t?.("work_item_activity.notification.parent_added")
        : t?.("work_item_activity.notification.parent_removed"),
    value: newValue !== "" ? newValue : oldValue,
    showConnector: false,
  }),
  relates_to: ({ t }) => ({
    action: t?.("work_item_activity.notification.relates_to"),
    value: null,
    showConnector: true,
  }),
  comment: ({ newValue, t }, renderCommentBox?: boolean) => ({
    action: t?.("work_item_activity.notification.commented"),
    value: renderCommentBox ? null : sanitizeCommentForNotification(newValue),
    showConnector: false,
  }),
  archived_at: ({ newValue, t }) => ({
    action:
      newValue === "restore"
        ? t?.("work_item_activity.notification.restored")
        : t?.("work_item_activity.notification.archived"),
    value: null,
    showConnector: false,
  }),
  None: ({ t }) => ({
    action: null,
    value: t?.("work_item_activity.notification.assigned_to_you"),
    showConnector: false,
  }),
  // Fields below only define value - action falls through to default handler
  attachment: ({ t }) => ({
    action: null,
    value: t?.("work_item_activity.notification.the_work_item"),
    showConnector: true,
  }),
  priority: ({ newValue, t }) => ({
    value: t ? getLocalizedPriority(newValue, t) : newValue,
    showConnector: true,
  }),
  state: ({ field, newValue, newIdentifier, projectId, getStateById, t }) => ({
    value:
      t && getStateById
        ? getLocalizedActivityStateValue({
            field,
            projectId,
            stateId: newIdentifier,
            rawValue: newValue,
            getStateById,
            t,
          })
        : newValue,
    showConnector: true,
  }),
  description: ({ newValue }) => ({
    value: stripAndTruncateHTML(newValue || "", 55),
    showConnector: true,
  }),
  estimate_time: ({ newValue, oldValue, t }) => ({
    value: formatTimeEstimateValue(newValue !== "" ? newValue : oldValue, t),
    showConnector: true,
  }),
};

// Helper to get content details from maps
export const getNotificationContentDetails = (
  fieldData: TNotificationFieldData,
  renderCommentBox?: boolean
): TNotificationContentDetails | null => {
  const { field } = fieldData;
  if (!field) return null;

  // Check base map first
  const baseHandler = BASE_NOTIFICATION_CONTENT_MAP[field];
  if (baseHandler) {
    // Special case for comment field that needs renderCommentBox
    if (field === "comment") {
      return (baseHandler as (data: TNotificationFieldData, renderCommentBox?: boolean) => TNotificationContentDetails)(
        fieldData,
        renderCommentBox
      );
    }
    return baseHandler(fieldData);
  }

  // Check additional map from plane-web (EE extensions)
  const additionalHandler = ADDITIONAL_NOTIFICATION_CONTENT_MAP[field];
  if (additionalHandler) {
    return additionalHandler(fieldData);
  }

  return null;
};
