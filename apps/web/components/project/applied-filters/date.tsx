/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import { PROJECT_CREATED_AT_FILTER_OPTIONS } from "@plane/constants";
import { useTranslation } from "@plane/i18n";
// helpers
import { getAppliedDateFilterLabel } from "@/components/common/applied-filters/date-utils";
import { RemovableChip } from "@/components/common/removable-chip";
// constants

type Props = {
  editable: boolean | undefined;
  handleRemove: (val: string) => void;
  values: string[];
};

export const AppliedDateFilters = observer(function AppliedDateFilters(props: Props) {
  const { editable, handleRemove, values } = props;
  const { t } = useTranslation();

  return (
    <>
      {values.map((date) => {
        const dateLabel = getAppliedDateFilterLabel(date, t, PROJECT_CREATED_AT_FILTER_OPTIONS);

        return (
          <RemovableChip
            key={date}
            variant="soft"
            label={dateLabel}
            ariaLabel={dateLabel}
            onRemove={editable ? () => handleRemove(date) : undefined}
          />
        );
      })}
    </>
  );
});
