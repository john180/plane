/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useMemo } from "react";
import { BlockingOutline, CloseCircleOutline, DuplicateOfOutline, RelatesToOutline } from "@makeplane/propel/icons";
import { i18nInstance, useTranslation } from "@plane/i18n";
import type { TRelationObject } from "@/components/issues/issue-detail-widgets/relations";
import type { TIssueRelationTypes } from "@plane/types";

export const ISSUE_RELATION_OPTIONS: Record<TIssueRelationTypes, TRelationObject> = {
  relates_to: {
    key: "relates_to",
    i18n_label: "issue.relation.relates_to",
    className: "bg-layer-1 text-secondary",
    icon: (size) => <RelatesToOutline height={size} width={size} className="text-secondary" />,
    get placeholder() {
      return i18nInstance.t("work_item_activity.relations.add_related_placeholder");
    },
  },
  duplicate: {
    key: "duplicate",
    i18n_label: "issue.relation.duplicate",
    className: "bg-layer-1 text-secondary",
    icon: (size) => <DuplicateOfOutline width={size} height={size} className="text-secondary" />,
    get placeholder() {
      return i18nInstance.t("none");
    },
  },
  blocked_by: {
    key: "blocked_by",
    i18n_label: "issue.relation.blocked_by",
    className: "bg-danger-subtle text-danger-primary",
    icon: (size) => <BlockingOutline width={size} height={size} className="text-secondary" />,
    get placeholder() {
      return i18nInstance.t("none");
    },
  },
  blocking: {
    key: "blocking",
    i18n_label: "issue.relation.blocking",
    className: "bg-yellow-500/20 text-yellow-700",
    icon: (size) => <CloseCircleOutline width={size} height={size} className="text-secondary" />,
    get placeholder() {
      return i18nInstance.t("none");
    },
  },
};

export const useTimeLineRelationOptions = (): Record<TIssueRelationTypes, TRelationObject> => {
  const { t } = useTranslation();

  return useMemo(
    () => ({
      relates_to: {
        ...ISSUE_RELATION_OPTIONS.relates_to,
        placeholder: t("work_item_activity.relations.add_related_placeholder"),
      },
      duplicate: {
        ...ISSUE_RELATION_OPTIONS.duplicate,
        placeholder: t("none"),
      },
      blocked_by: {
        ...ISSUE_RELATION_OPTIONS.blocked_by,
        placeholder: t("none"),
      },
      blocking: {
        ...ISSUE_RELATION_OPTIONS.blocking,
        placeholder: t("none"),
      },
    }),
    [t]
  );
};
