/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { Fragment, useContext } from "react";
import type { ReactNode } from "react";
import { observer } from "mobx-react";
// plane imports
import { useTranslation } from "@plane/i18n";
import type { TNotification } from "@plane/types";
import { cn } from "@plane/utils";
// components
import { LiteTextEditor } from "@/components/editor/lite-text";
import { makeSlotToken } from "@/components/issues/issue-detail/issue-activity/activity/actions/helpers/activity";
import { StoreContext } from "@/lib/store-context";
import { renderAdditionalAction, renderAdditionalValue, shouldShowConnector } from "../../notification-card/content";
import { buildFallbackContentDetails, getNotificationContentDetails, isRemovalVerb } from "./content.helper";
import type { TNotificationFieldData } from "./content.helper";

export { BASE_NOTIFICATION_CONTENT_MAP, getNotificationContentDetails } from "./content.helper";
export type {
  TNotificationContentDetails,
  TNotificationContentHandler,
  TNotificationContentMap,
  TNotificationFieldData,
} from "./content.helper";

type TNotificationIssueActivityWithIdentifiers = NonNullable<TNotification["data"]>["issue_activity"] & {
  new_identifier?: string | null;
  old_identifier?: string | null;
};

const SLOT_PREFIX = "[[SLOT:";
const SLOT_SUFFIX = "]]";
const SLOT_PATTERN = /(\[\[SLOT:[a-zA-Z0-9_]+\]\])/g;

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

export const NotificationContent = observer(function NotificationContent({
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
  const storeContext = useContext(StoreContext);
  const stateStore = storeContext?.state;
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
    projectId: projectId || notification.project,
    getStateById: stateStore
      ? (stateId) => stateStore.getStateById(stateId) ?? stateStore.getIntakeStateById(stateId)
      : undefined,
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
});
