/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { createElement, Fragment } from "react";
import type { ReactNode } from "react";
import { DEFAULT_STATE_TRANSLATION_KEYS, getLocalizedStateName } from "@plane/i18n";
import type { TTranslationStore } from "@plane/i18n";

export type TActivityTranslate = TTranslationStore["t"];

export type TActivityStateRecord = {
  id?: string;
  name: string;
  project_id?: string | null;
  default_state_key?: string | null;
};

export type TLocalizedActivityStateParams = {
  field: string | null | undefined;
  projectId: string | null | undefined;
  stateId: string | null | undefined;
  rawValue: string | null | undefined;
  getStateById: (stateId: string) => TActivityStateRecord | undefined;
  t: TActivityTranslate;
};

export const getLocalizedActivityStateValue = ({
  field,
  projectId,
  stateId,
  rawValue,
  getStateById,
  t,
}: TLocalizedActivityStateParams): string | undefined => {
  if (rawValue === null || rawValue === undefined) return undefined;
  if (field !== "state" || rawValue.length === 0 || !projectId || !stateId) {
    return rawValue;
  }

  const cachedState = getStateById(stateId);
  if (!cachedState || (cachedState.id !== undefined && cachedState.id !== stateId)) {
    return rawValue;
  }
  if (cachedState.project_id !== projectId) {
    return rawValue;
  }

  const defaultStateKey = cachedState.default_state_key;
  if (
    typeof defaultStateKey !== "string" ||
    !Object.prototype.hasOwnProperty.call(DEFAULT_STATE_TRANSLATION_KEYS, defaultStateKey)
  ) {
    return rawValue;
  }

  if (cachedState.name !== rawValue) {
    return rawValue;
  }

  return getLocalizedStateName(t, cachedState);
};

const SLOT_PREFIX = "[[SLOT:";
const SLOT_SUFFIX = "]]";
const SLOT_PATTERN = /(\[\[SLOT:[a-zA-Z0-9_]+\]\])/g;

export const makeSlotToken = (name: string): string => `${SLOT_PREFIX}${name}${SLOT_SUFFIX}`;

export const renderLocalizedTemplate = (template: string, slots: Record<string, ReactNode>): ReactNode => {
  const parts = template.split(SLOT_PATTERN);
  return parts.map((part, index) => {
    if (part.startsWith(SLOT_PREFIX) && part.endsWith(SLOT_SUFFIX)) {
      const slotName = part.slice(SLOT_PREFIX.length, -SLOT_SUFFIX.length);
      if (slotName in slots) {
        return createElement(Fragment, { key: `${slotName}-${index}` }, slots[slotName]);
      }
    }
    return part ? createElement(Fragment, { key: `text-${index}` }, part) : null;
  });
};

export const getLocalizedPriority = (priority: string | undefined | null, t: TActivityTranslate): string => {
  const normalized = priority?.trim().toLowerCase();
  switch (normalized) {
    case "urgent":
      return t("work_item_activity.priority.urgent");
    case "high":
      return t("work_item_activity.priority.high");
    case "medium":
      return t("work_item_activity.priority.medium");
    case "low":
      return t("work_item_activity.priority.low");
    case "none":
    case "":
    case undefined:
      return t("work_item_activity.priority.none");
    default:
      return priority ?? t("work_item_activity.priority.none");
  }
};

export const getLocalizedActivityVerb = (verb: string | undefined | null, t: TActivityTranslate): string => {
  switch (verb?.trim().toLowerCase()) {
    case "created":
      return t("work_item_activity.project_activity.verbs.created");
    case "updated":
      return t("work_item_activity.project_activity.verbs.updated");
    case "deleted":
      return t("work_item_activity.project_activity.verbs.deleted");
    case "added":
      return t("work_item_activity.project_activity.verbs.added");
    case "removed":
      return t("work_item_activity.project_activity.verbs.removed");
    default:
      return t("work_item_activity.project_activity.verbs.default");
  }
};

export const getRelationActivityContent = (
  activity: { field?: string | null; old_value?: string | null; new_value?: string | null } | undefined,
  t: TActivityTranslate,
  options?: { issueNode?: ReactNode; targetNode?: ReactNode }
): ReactNode => {
  if (!activity) return undefined;

  const isAdded = !activity.old_value;
  const issueNode = options?.issueNode ?? t("work_item_activity.common.this_work_item");
  const rawTarget = isAdded ? activity.new_value : activity.old_value;
  const targetNode =
    options?.targetNode ??
    (rawTarget
      ? createElement("span", { className: "font-medium text-primary" }, rawTarget)
      : t("work_item_activity.common.a_work_item"));

  const params = {
    issue: makeSlotToken("issue"),
    target: makeSlotToken("target"),
  };
  const slots = { issue: issueNode, target: targetNode };

  switch (activity.field) {
    case "blocking":
      return renderLocalizedTemplate(
        isAdded
          ? t("work_item_activity.issue_activity.relation.blocking_added", params)
          : t("work_item_activity.issue_activity.relation.blocking_removed", params),
        slots
      );
    case "blocked_by":
      return renderLocalizedTemplate(
        isAdded
          ? t("work_item_activity.issue_activity.relation.blocked_by_added", params)
          : t("work_item_activity.issue_activity.relation.blocked_by_removed", params),
        slots
      );
    case "duplicate":
      return renderLocalizedTemplate(
        isAdded
          ? t("work_item_activity.issue_activity.relation.duplicate_added", params)
          : t("work_item_activity.issue_activity.relation.duplicate_removed", params),
        slots
      );
    case "relates_to":
      return renderLocalizedTemplate(
        isAdded
          ? t("work_item_activity.issue_activity.relation.relates_to_added", params)
          : t("work_item_activity.issue_activity.relation.relates_to_removed", params),
        slots
      );
    default:
      return renderLocalizedTemplate(
        isAdded
          ? t("work_item_activity.issue_activity.relation.fallback_added", params)
          : t("work_item_activity.issue_activity.relation.fallback_removed", params),
        slots
      );
  }
};
