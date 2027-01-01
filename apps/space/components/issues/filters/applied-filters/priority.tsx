/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { ISSUE_PRIORITY_FILTERS } from "@plane/constants";
import { PriorityIcon } from "@plane/blocks/icons";
import { useTranslation } from "@plane/i18n";
import { CloseOutline } from "@makeplane/propel/icons";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import type { TIssuePriorities } from "@plane/blocks/icons";

type Props = {
  handleRemove: (val: string) => void;
  values: TIssuePriorities[];
};

export function AppliedPriorityFilters(props: Props) {
  const { handleRemove, values } = props;
  const { t } = useTranslation();

  const getPriorityLabel = (priority: TIssuePriorities): string => {
    const matched = ISSUE_PRIORITY_FILTERS.find((item) => item.key === priority);
    return matched ? t(matched.titleTranslationKey) : priority;
  };

  return (
    <>
      {values?.map((priority) => {
        const priorityLabel = getPriorityLabel(priority);
        return (
          <div key={priority} className="flex items-center gap-1 rounded-sm bg-layer-3 p-1 text-caption-sm-regular">
            <PriorityIcon priority={priority} className={`h-3 w-3`} />
            {priorityLabel}
            <IconButton
              variant="ghost"
              size="xs"
              aria-label={`${t("common.remove")} ${priorityLabel}`}
              showTooltip={false}
              icon={<Icon icon={CloseOutline} />}
              onClick={() => handleRemove(priority)}
            />
          </div>
        );
      })}
    </>
  );
}
