/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { Fragment } from "react";
import type { ReactNode } from "react";
// plane imports
import { useTranslation } from "@plane/i18n";
import type { TTranslationKeys, TTranslationStore } from "@plane/i18n";
import type { TNotification } from "@plane/types";
import { cn, renderFormattedDate, sanitizeCommentForNotification, stripAndTruncateHTML } from "@plane/utils";
// components
import { LiteTextEditor } from "@/components/editor/lite-text";
import {
  getLocalizedPriority,
  makeSlotToken,
} from "@/components/issues/issue-detail/issue-activity/activity/actions/helpers/activity";
import { formatTimeEstimateValue } from "@/helpers/display-format-i18n.helper";
import {
  ADDITIONAL_NOTIFICATION_CONTENT_MAP,
  formatNotificationStateValue,
  getLocalizedIntakeStatus,
  getLocalizedNotificationField,
  renderAdditionalAction,
  renderAdditionalValue,
  resolveNotificationValue,
  shouldShowConnector,
} from "../../notification-card/content";

// Types
export type TNotificationFieldData = {
  field: string | undefined;
  newValue: string | undefined;
  oldValue: string | undefined;
  verb: string | undefined;
  t?: TTranslationStore["t"];
  currentLocale?: string;
  newIdentifier?: string | null;
  oldIdentifier?: string | null;
};

export type TNotificationContentDetails = {
  action?: ReactNode;
  value?: ReactNode;
  showConnector?: boolean;
  sentenceKey?: TTranslationKeys;
  sentenceField?: string;
  sentence?: ReactNode;
};

export type TNotificationContentHandler = (
  data: TNotificationFieldData,
  renderCommentBox?: boolean
) => TNotificationContentDetails | null;

export type TNotificationContentMap = {
  [key: string]: TNotificationContentHandler;
};

type TNotificationIssueActivityWithIdentifiers = NonNullable<TNotification["data"]>["issue_activity"] & {
  new_identifier?: string | null;
  old_identifier?: string | null;
};

const SLOT_PREFIX = "[[SLOT:";
const SLOT_SUFFIX = "]]";
const SLOT_PATTERN = /(\[\[SLOT:[a-zA-Z0-9_]+\]\])/g;

const isRemovalVerb = (verb: string | undefined): boolean => {
  const normalized = verb?.trim().toLowerCase();
  return normalized === "deleted" || normalized === "removed";
};

const isAdditionVerb = (verb: string | undefined): boolean => {
  const normalized = verb?.trim().toLowerCase();
  return normalized === "created" || normalized === "added";
};

const renderNotificationSentence = (
  template: string,
  slots: Record<string, ReactNode>,
  hasActor: boolean
): ReactNode => {
  const parts = template.split(SLOT_PATTERN);
  let trimmedAfterEmptyActor = hasActor;
  let offset = 0;

  return parts.map((part) => {
    const partOffset = offset;
    offset += part.length;

    if (part.startsWith(SLOT_PREFIX) && part.endsWith(SLOT_SUFFIX)) {
      const slotName = part.slice(SLOT_PREFIX.length, -SLOT_SUFFIX.length);
      if (slotName in slots) {
        return <Fragment key={`slot-${slotName}-${partOffset}`}>{slots[slotName]}</Fragment>;
      }
    }

    if (!part) return null;
    const textPart = !trimmedAfterEmptyActor ? part.replace(/^\s+/, "") : part;
    trimmedAfterEmptyActor = true;
    return textPart ? (
      <span key={`text-${partOffset}`} className="text-tertiary">
        {textPart}
      </span>
    ) : null;
  });
};

const buildRelationContentDetails = (
  fieldData: TNotificationFieldData,
  keys: {
    added: TTranslationKeys;
    addedUnknown: TTranslationKeys;
    removed: TTranslationKeys;
    removedUnknown: TTranslationKeys;
  }
): TNotificationContentDetails => {
  const cleanNew = resolveNotificationValue(fieldData.newValue, { treatPythonNoneAsEmpty: true });
  const cleanOld = resolveNotificationValue(fieldData.oldValue, { treatPythonNoneAsEmpty: true });
  const removed = isRemovalVerb(fieldData.verb) || (!cleanNew && Boolean(cleanOld));
  const target = removed ? cleanOld : cleanNew;

  if (removed) {
    return {
      sentenceKey: target ? keys.removed : keys.removedUnknown,
      value: target ?? null,
    };
  }

  return {
    sentenceKey: target ? keys.added : keys.addedUnknown,
    value: target ?? null,
  };
};

const buildCollectionContentDetails = (
  fieldData: TNotificationFieldData,
  keys: {
    added: TTranslationKeys;
    addedUnknown: TTranslationKeys;
    updated: TTranslationKeys;
    updatedUnknown: TTranslationKeys;
    removed: TTranslationKeys;
    removedUnknown: TTranslationKeys;
  },
  treatPythonNoneAsEmpty = false
): TNotificationContentDetails => {
  const cleanNew = resolveNotificationValue(fieldData.newValue, {
    treatPythonNoneAsEmpty,
    identifier: fieldData.newIdentifier,
    verb: fieldData.verb,
  });
  const cleanOld = resolveNotificationValue(fieldData.oldValue, {
    treatPythonNoneAsEmpty,
    identifier: fieldData.oldIdentifier,
  });
  const removed = isRemovalVerb(fieldData.verb) || (!cleanNew && Boolean(cleanOld));

  if (removed) {
    return {
      sentenceKey: cleanOld ? keys.removed : keys.removedUnknown,
      value: cleanOld ?? null,
    };
  }

  if (isAdditionVerb(fieldData.verb)) {
    return {
      sentenceKey: cleanNew ? keys.added : keys.addedUnknown,
      value: cleanNew ?? null,
    };
  }

  return {
    sentenceKey: cleanNew ? keys.updated : keys.updatedUnknown,
    value: cleanNew ?? null,
  };
};

const buildEstimatePointContentDetails = (fieldData: TNotificationFieldData): TNotificationContentDetails => {
  const cleanNew = resolveNotificationValue(fieldData.newValue, {
    identifier: fieldData.newIdentifier,
    verb: fieldData.verb,
  });
  const cleanOld = resolveNotificationValue(fieldData.oldValue, {
    identifier: fieldData.oldIdentifier,
  });

  if (isRemovalVerb(fieldData.verb) || !cleanNew) {
    return {
      sentenceKey: cleanOld
        ? "workspace_notifications.sentences.estimate_point_removed_value"
        : "workspace_notifications.sentences.estimate_point_removed",
      value: cleanOld ?? null,
    };
  }

  return {
    sentenceKey: "workspace_notifications.sentences.estimate_point_set",
    value: cleanNew,
  };
};

// Base notification content map for core fields
export const BASE_NOTIFICATION_CONTENT_MAP: TNotificationContentMap = {
  None: ({ verb }) => ({
    sentenceKey: isRemovalVerb(verb)
      ? "workspace_notifications.sentences.issue_deleted"
      : "workspace_notifications.sentences.assigned_to_you",
    value: null,
  }),
  issue: ({ verb }) => {
    if (isRemovalVerb(verb)) {
      return { sentenceKey: "workspace_notifications.sentences.issue_deleted", value: null };
    }
    if (isAdditionVerb(verb)) {
      return { sentenceKey: "workspace_notifications.sentences.issue_created", value: null };
    }
    return { sentenceKey: "workspace_notifications.sentences.issue_updated", value: null };
  },
  comment: ({ newValue, verb }, renderCommentBox?: boolean) => {
    if (isRemovalVerb(verb)) {
      return { sentenceKey: "workspace_notifications.sentences.comment_deleted", value: null };
    }

    const isUpdated = verb?.trim().toLowerCase() === "updated";
    if (renderCommentBox) {
      return {
        sentenceKey: isUpdated
          ? "workspace_notifications.sentences.comment_updated_box"
          : "workspace_notifications.sentences.comment_created_box",
        value: null,
      };
    }

    const rawComment = resolveNotificationValue(newValue, { verb });
    const sanitizedComment = rawComment ? sanitizeCommentForNotification(rawComment) : undefined;
    const displayComment = sanitizedComment && sanitizedComment.trim() !== "" ? sanitizedComment : undefined;

    if (displayComment) {
      return {
        sentenceKey: isUpdated
          ? "workspace_notifications.sentences.comment_updated_inline"
          : "workspace_notifications.sentences.comment_created_inline",
        value: displayComment,
      };
    }

    return {
      sentenceKey: isUpdated
        ? "workspace_notifications.sentences.comment_updated"
        : "workspace_notifications.sentences.comment_created",
      value: null,
    };
  },
  attachment: ({ verb }) => ({
    sentenceKey: isRemovalVerb(verb)
      ? "workspace_notifications.sentences.attachment_removed"
      : "workspace_notifications.sentences.attachment_uploaded",
    value: null,
  }),
  assignees: ({ newValue, oldValue, verb, newIdentifier, oldIdentifier }) => {
    const cleanNew = resolveNotificationValue(newValue, { identifier: newIdentifier, verb });
    const cleanOld = resolveNotificationValue(oldValue, { identifier: oldIdentifier });
    if (!isRemovalVerb(verb) && cleanNew) {
      return { sentenceKey: "workspace_notifications.sentences.assignee_added", value: cleanNew };
    }
    return {
      sentenceKey: cleanOld
        ? "workspace_notifications.sentences.assignee_removed"
        : "workspace_notifications.sentences.assignee_removed_unknown",
      value: cleanOld ?? null,
    };
  },
  labels: ({ newValue, oldValue, verb, newIdentifier, oldIdentifier }) => {
    const cleanNew = resolveNotificationValue(newValue, { identifier: newIdentifier, verb });
    const cleanOld = resolveNotificationValue(oldValue, { identifier: oldIdentifier });
    if (!isRemovalVerb(verb) && cleanNew) {
      return { sentenceKey: "workspace_notifications.sentences.label_added", value: cleanNew };
    }
    return {
      sentenceKey: cleanOld
        ? "workspace_notifications.sentences.label_removed"
        : "workspace_notifications.sentences.label_removed_unknown",
      value: cleanOld ?? null,
    };
  },
  start_date: ({ newValue, verb, currentLocale }) => {
    const cleanDate = resolveNotificationValue(newValue, { treatPythonNoneAsEmpty: true, verb });
    const formattedDate = cleanDate ? renderFormattedDate(cleanDate, undefined, currentLocale) : undefined;
    if (!isRemovalVerb(verb) && formattedDate) {
      return { sentenceKey: "workspace_notifications.sentences.start_date_set", value: formattedDate };
    }
    return { sentenceKey: "workspace_notifications.sentences.start_date_removed", value: null };
  },
  target_date: ({ newValue, verb, currentLocale }) => {
    const cleanDate = resolveNotificationValue(newValue, { treatPythonNoneAsEmpty: true, verb });
    const formattedDate = cleanDate ? renderFormattedDate(cleanDate, undefined, currentLocale) : undefined;
    if (!isRemovalVerb(verb) && formattedDate) {
      return { sentenceKey: "workspace_notifications.sentences.target_date_set", value: formattedDate };
    }
    return { sentenceKey: "workspace_notifications.sentences.target_date_removed", value: null };
  },
  parent: ({ newValue, oldValue, verb }) => {
    const cleanNew = resolveNotificationValue(newValue, { treatPythonNoneAsEmpty: true, verb });
    const cleanOld = resolveNotificationValue(oldValue, { treatPythonNoneAsEmpty: true });
    if (!isRemovalVerb(verb) && cleanNew) {
      return { sentenceKey: "workspace_notifications.sentences.parent_set", value: cleanNew };
    }
    return {
      sentenceKey: cleanOld
        ? "workspace_notifications.sentences.parent_removed"
        : "workspace_notifications.sentences.parent_removed_unknown",
      value: cleanOld ?? null,
    };
  },
  blocking: (fieldData) =>
    buildRelationContentDetails(fieldData, {
      added: "workspace_notifications.sentences.blocking_added",
      addedUnknown: "workspace_notifications.sentences.blocking_added_unknown",
      removed: "workspace_notifications.sentences.blocking_removed",
      removedUnknown: "workspace_notifications.sentences.blocking_removed_unknown",
    }),
  blocked_by: (fieldData) =>
    buildRelationContentDetails(fieldData, {
      added: "workspace_notifications.sentences.blocked_by_added",
      addedUnknown: "workspace_notifications.sentences.blocked_by_added_unknown",
      removed: "workspace_notifications.sentences.blocked_by_removed",
      removedUnknown: "workspace_notifications.sentences.blocked_by_removed_unknown",
    }),
  duplicate: (fieldData) =>
    buildRelationContentDetails(fieldData, {
      added: "workspace_notifications.sentences.duplicate_added",
      addedUnknown: "workspace_notifications.sentences.duplicate_added_unknown",
      removed: "workspace_notifications.sentences.duplicate_removed",
      removedUnknown: "workspace_notifications.sentences.duplicate_removed_unknown",
    }),
  relates_to: (fieldData) =>
    buildRelationContentDetails(fieldData, {
      added: "workspace_notifications.sentences.relates_to_added",
      addedUnknown: "workspace_notifications.sentences.relates_to_added_unknown",
      removed: "workspace_notifications.sentences.relates_to_removed",
      removedUnknown: "workspace_notifications.sentences.relates_to_removed_unknown",
    }),
  state: (fieldData) => {
    const stateValue = formatNotificationStateValue(fieldData);
    if (!isRemovalVerb(fieldData.verb) && stateValue) {
      return { sentenceKey: "workspace_notifications.sentences.state_set", value: stateValue };
    }
    return { sentenceKey: "workspace_notifications.sentences.state_cleared", value: null };
  },
  priority: ({ newValue, t }) => ({
    sentenceKey: "workspace_notifications.sentences.priority_set",
    value: t ? getLocalizedPriority(newValue, t) : newValue,
  }),
  name: ({ newValue, verb }) => {
    const cleanName = resolveNotificationValue(newValue, { verb });
    if (!isRemovalVerb(verb) && cleanName) {
      return { sentenceKey: "workspace_notifications.sentences.name_set", value: cleanName };
    }
    return { sentenceKey: "workspace_notifications.sentences.name_updated", value: null };
  },
  description: ({ newValue, verb }) => {
    if (isRemovalVerb(verb)) {
      return { sentenceKey: "workspace_notifications.sentences.description_removed", value: null };
    }
    const rawDescription = resolveNotificationValue(newValue, { verb });
    const truncated = rawDescription ? stripAndTruncateHTML(rawDescription, 55) : "";
    if (truncated.trim() !== "") {
      return { sentenceKey: "workspace_notifications.sentences.description_updated_inline", value: truncated };
    }
    return { sentenceKey: "workspace_notifications.sentences.description_updated", value: null };
  },
  estimate_time: ({ newValue, oldValue, verb, t }) => {
    const cleanNew = resolveNotificationValue(newValue, { treatPythonNoneAsEmpty: true, verb });
    const cleanOld = resolveNotificationValue(oldValue, { treatPythonNoneAsEmpty: true });
    const formattedNew = cleanNew ? formatTimeEstimateValue(cleanNew, t) : "";
    const formattedOld = cleanOld ? formatTimeEstimateValue(cleanOld, t) : "";

    if (!isRemovalVerb(verb) && formattedNew) {
      return { sentenceKey: "workspace_notifications.sentences.estimate_time_set", value: formattedNew };
    }
    return {
      sentenceKey: formattedOld
        ? "workspace_notifications.sentences.estimate_time_removed_value"
        : "workspace_notifications.sentences.estimate_time_removed",
      value: formattedOld || null,
    };
  },
  estimate_point: buildEstimatePointContentDetails,
  estimate_categories: buildEstimatePointContentDetails,
  archived_at: ({ newValue }) => ({
    sentenceKey:
      newValue === "restore"
        ? "workspace_notifications.sentences.restored"
        : "workspace_notifications.sentences.archived",
    value: null,
  }),
  link: (fieldData) =>
    buildCollectionContentDetails(fieldData, {
      added: "workspace_notifications.sentences.link_added",
      addedUnknown: "workspace_notifications.sentences.link_added_unknown",
      updated: "workspace_notifications.sentences.link_updated",
      updatedUnknown: "workspace_notifications.sentences.link_updated_unknown",
      removed: "workspace_notifications.sentences.link_removed",
      removedUnknown: "workspace_notifications.sentences.link_removed_unknown",
    }),
  cycle: (fieldData) =>
    buildCollectionContentDetails(fieldData, {
      added: "workspace_notifications.sentences.cycle_added",
      addedUnknown: "workspace_notifications.sentences.cycle_added_unknown",
      updated: "workspace_notifications.sentences.cycle_updated",
      updatedUnknown: "workspace_notifications.sentences.cycle_updated_unknown",
      removed: "workspace_notifications.sentences.cycle_removed",
      removedUnknown: "workspace_notifications.sentences.cycle_removed_unknown",
    }),
  cycles: (fieldData) =>
    buildCollectionContentDetails(fieldData, {
      added: "workspace_notifications.sentences.cycle_added",
      addedUnknown: "workspace_notifications.sentences.cycle_added_unknown",
      updated: "workspace_notifications.sentences.cycle_updated",
      updatedUnknown: "workspace_notifications.sentences.cycle_updated_unknown",
      removed: "workspace_notifications.sentences.cycle_removed",
      removedUnknown: "workspace_notifications.sentences.cycle_removed_unknown",
    }),
  module: (fieldData) =>
    buildCollectionContentDetails(fieldData, {
      added: "workspace_notifications.sentences.module_added",
      addedUnknown: "workspace_notifications.sentences.module_added_unknown",
      updated: "workspace_notifications.sentences.module_updated",
      updatedUnknown: "workspace_notifications.sentences.module_updated_unknown",
      removed: "workspace_notifications.sentences.module_removed",
      removedUnknown: "workspace_notifications.sentences.module_removed_unknown",
    }),
  modules: (fieldData) =>
    buildCollectionContentDetails(fieldData, {
      added: "workspace_notifications.sentences.module_added",
      addedUnknown: "workspace_notifications.sentences.module_added_unknown",
      updated: "workspace_notifications.sentences.module_updated",
      updatedUnknown: "workspace_notifications.sentences.module_updated_unknown",
      removed: "workspace_notifications.sentences.module_removed",
      removedUnknown: "workspace_notifications.sentences.module_removed_unknown",
    }),
  sub_issue: (fieldData) =>
    buildCollectionContentDetails(
      fieldData,
      {
        added: "workspace_notifications.sentences.sub_issue_added",
        addedUnknown: "workspace_notifications.sentences.sub_issue_added_unknown",
        updated: "workspace_notifications.sentences.sub_issue_updated",
        updatedUnknown: "workspace_notifications.sentences.sub_issue_updated_unknown",
        removed: "workspace_notifications.sentences.sub_issue_removed",
        removedUnknown: "workspace_notifications.sentences.sub_issue_removed_unknown",
      },
      true
    ),
  inbox: ({ newValue, t }) => {
    const localizedStatus = t ? getLocalizedIntakeStatus(newValue, t) : newValue;
    return {
      sentenceKey: localizedStatus
        ? "workspace_notifications.sentences.intake_updated"
        : "workspace_notifications.sentences.intake_updated_unknown",
      value: localizedStatus ?? null,
    };
  },
  intake: ({ newValue, t }) => {
    const localizedStatus = t ? getLocalizedIntakeStatus(newValue, t) : newValue;
    return {
      sentenceKey: localizedStatus
        ? "workspace_notifications.sentences.intake_updated"
        : "workspace_notifications.sentences.intake_updated_unknown",
      value: localizedStatus ?? null,
    };
  },
  mention: () => ({
    sentenceKey: "workspace_notifications.sentences.mentioned",
    value: null,
  }),
};

const buildFallbackContentDetails = (
  fieldData: TNotificationFieldData,
  t: TTranslationStore["t"]
): TNotificationContentDetails => {
  const { field, newValue, verb, newIdentifier } = fieldData;

  if (!field) {
    return {
      sentenceKey: isRemovalVerb(verb)
        ? "workspace_notifications.sentences.issue_deleted"
        : "workspace_notifications.sentences.assigned_to_you",
      value: null,
    };
  }

  if (field.startsWith("estimate_")) {
    return buildEstimatePointContentDetails(fieldData);
  }

  const localizedField = getLocalizedNotificationField(field, t);
  const normalizedVerb = verb?.trim().toLowerCase();

  if (normalizedVerb === "deleted") {
    return {
      sentenceKey: "workspace_notifications.sentences.fallback_deleted",
      sentenceField: localizedField,
      value: null,
    };
  }

  if (normalizedVerb === "removed") {
    return {
      sentenceKey: "workspace_notifications.sentences.fallback_removed",
      sentenceField: localizedField,
      value: null,
    };
  }

  const cleanValue = resolveNotificationValue(newValue, { identifier: newIdentifier, verb });

  if (normalizedVerb === "created" || normalizedVerb === "added") {
    return {
      sentenceKey: cleanValue
        ? "workspace_notifications.sentences.fallback_created_with_value"
        : "workspace_notifications.sentences.fallback_created",
      sentenceField: localizedField,
      value: cleanValue ?? null,
    };
  }

  return {
    sentenceKey: cleanValue
      ? "workspace_notifications.sentences.fallback_updated_with_value"
      : "workspace_notifications.sentences.fallback_updated",
    sentenceField: localizedField,
    value: cleanValue ?? null,
  };
};

// Helper to get content details from maps
const getNotificationContentDetails = (
  fieldData: TNotificationFieldData,
  renderCommentBox?: boolean
): TNotificationContentDetails | null => {
  const { field } = fieldData;
  if (!field) return null;

  // Check base map first
  const baseHandler = BASE_NOTIFICATION_CONTENT_MAP[field];
  if (baseHandler) {
    return baseHandler(fieldData, renderCommentBox);
  }

  // Check additional map from plane-web (EE extensions)
  const additionalHandler = ADDITIONAL_NOTIFICATION_CONTENT_MAP[field];
  if (additionalHandler) {
    return additionalHandler(fieldData, renderCommentBox);
  }

  return null;
};

export function NotificationContent({
  notification,
  workspaceId,
  workspaceSlug,
  projectId,
  renderCommentBox = false,
  isUnread = false,
}: {
  notification: TNotification;
  workspaceId: string;
  workspaceSlug: string;
  projectId: string;
  renderCommentBox?: boolean;
  isUnread?: boolean;
}) {
  const { t, currentLocale } = useTranslation();
  const { data, triggered_by_details: triggeredBy } = notification;
  const emphasisClassName = isUnread ? "font-semibold" : "font-medium";
  const issueActivity = data?.issue_activity as TNotificationIssueActivityWithIdentifiers | undefined;
  const notificationField = issueActivity?.field;
  const newValue = issueActivity?.new_value;
  const oldValue = issueActivity?.old_value;
  const verb = issueActivity?.verb;

  const fieldData: TNotificationFieldData = {
    field: notificationField,
    newValue,
    oldValue,
    verb,
    t,
    currentLocale,
    newIdentifier: issueActivity?.new_identifier,
    oldIdentifier: issueActivity?.old_identifier,
  };

  const actorName = (triggeredBy?.is_bot ? triggeredBy.first_name : triggeredBy?.display_name)?.trim() ?? "";
  const hasActor = actorName !== "";
  const actorNode = hasActor ? <span className={cn("text-primary", emphasisClassName)}>{actorName}</span> : null;

  const contentDetails = getNotificationContentDetails(fieldData, renderCommentBox);
  const resolvedDetails = contentDetails ?? buildFallbackContentDetails(fieldData, t);

  const shouldRenderRichCommentEditor = notificationField === "comment" && renderCommentBox && !isRemovalVerb(verb);

  const renderBody = (): ReactNode => {
    if (resolvedDetails.sentence !== undefined) {
      return resolvedDetails.sentence;
    }

    if (resolvedDetails.sentenceKey) {
      const valueNode =
        resolvedDetails.value !== undefined && resolvedDetails.value !== null && resolvedDetails.value !== "" ? (
          <span className={cn("text-primary", emphasisClassName)}>{resolvedDetails.value}</span>
        ) : null;

      const params: Record<string, string> = {
        actor: makeSlotToken("actor"),
      };
      if (valueNode !== null) {
        params.value = makeSlotToken("value");
      }
      if (resolvedDetails.sentenceField !== undefined) {
        params.field = makeSlotToken("field");
      }

      const template = t(resolvedDetails.sentenceKey, params);
      return renderNotificationSentence(
        template,
        {
          actor: actorNode,
          value: valueNode,
          field: resolvedDetails.sentenceField,
        },
        hasActor
      );
    }

    // Legacy EE extension compatibility path
    const legacyAction =
      "action" in resolvedDetails
        ? resolvedDetails.action
        : notificationField
          ? renderAdditionalAction(notificationField, verb, t)
          : "";
    const legacyValue =
      "value" in resolvedDetails ? resolvedDetails.value : renderAdditionalValue(notificationField, newValue, oldValue);
    const legacyConnector =
      resolvedDetails.showConnector !== undefined
        ? resolvedDetails.showConnector
        : shouldShowConnector(notificationField);

    return (
      <>
        {actorNode}
        {hasActor && legacyAction ? " " : null}
        {legacyAction && <span className="text-tertiary">{legacyAction}</span>}
        {!isRemovalVerb(verb) && legacyValue !== undefined && legacyValue !== null && legacyValue !== "" && (
          <>
            {legacyConnector && (
              <span className="text-tertiary"> {t("work_item_activity.notification.connector_to")}</span>
            )}{" "}
            <span className={cn("text-primary", emphasisClassName)}>{legacyValue}</span>
          </>
        )}
      </>
    );
  };

  return (
    <>
      {renderBody()}
      {shouldRenderRichCommentEditor && (
        <div className="origin-left scale-75">
          <LiteTextEditor
            editable={false}
            id=""
            initialValue={newValue ?? ""}
            workspaceId={workspaceId}
            workspaceSlug={workspaceSlug}
            projectId={projectId}
            displayConfig={{
              fontSize: "small-font",
            }}
          />
        </div>
      )}
    </>
  );
}
