/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { ISSUE_ORDER_BY_OPTIONS } from "@plane/constants";
import type { TIssueOrderByOptions } from "@plane/types";

export type TOverlayTranslator = (key: string, params?: Record<string, unknown>) => string;

export type TOrderedBySentenceParts = {
  prefix: string;
  label: string;
  suffix: string;
};

const ORDER_BY_PLACEHOLDER_TOKEN = "__PLANE_ORDER_BY__";

export function getOrderByTranslationKey(orderBy: TIssueOrderByOptions | undefined): string | undefined {
  if (!orderBy) return undefined;
  const translationKey = ISSUE_ORDER_BY_OPTIONS.find((orderByObj) => orderByObj.key === orderBy)?.titleTranslationKey;
  return translationKey || undefined;
}

export function getGroupDragOverlayOrderedByParts(
  orderBy: TIssueOrderByOptions | undefined,
  t: TOverlayTranslator
): TOrderedBySentenceParts | null {
  const orderByTranslationKey = getOrderByTranslationKey(orderBy);
  if (!orderByTranslationKey) return null;

  const label = t(orderByTranslationKey);
  if (!label) return null;

  const sentenceTemplate = t("shared_copy.drag_overlay.ordered_by", {
    orderBy: ORDER_BY_PLACEHOLDER_TOKEN,
  });
  const tokenIndex = sentenceTemplate.indexOf(ORDER_BY_PLACEHOLDER_TOKEN);

  if (tokenIndex === -1) {
    return {
      prefix: t("shared_copy.drag_overlay.ordered_by", { orderBy: label }),
      label: "",
      suffix: "",
    };
  }

  return {
    prefix: sentenceTemplate.slice(0, tokenIndex),
    label,
    suffix: sentenceTemplate.slice(tokenIndex + ORDER_BY_PLACEHOLDER_TOKEN.length),
  };
}

export function getGroupDragOverlayMoveMessage(isEpic: boolean, t: TOverlayTranslator): string {
  const entityLabel = t(isEpic ? "shared_copy.drag_overlay.entity_epic" : "shared_copy.drag_overlay.entity_work_item");
  return t("entity.drop_here_to_move", { entity: entityLabel });
}
