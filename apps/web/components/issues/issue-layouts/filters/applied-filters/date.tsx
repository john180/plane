/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
// icons
import { DATE_AFTER_FILTER_OPTIONS } from "@plane/constants";
import { useTranslation } from "@plane/i18n";
// helpers
import { RemovableChip } from "@/components/common/removable-chip";
import { formatLocalizedCustomDateFilterLabel, getLocalizedDateFilterOptionName } from "../i18n-helpers";
// constants

type Props = {
  handleRemove: (val: string) => void;
  values: string[];
};

export const AppliedDateFilters = observer(function AppliedDateFilters(props: Props) {
  const { handleRemove, values } = props;
  const { t } = useTranslation();

  const getDateLabel = (value: string): string => {
    const dateDetails = DATE_AFTER_FILTER_OPTIONS.find((d) => d.value === value);
    if (dateDetails) return getLocalizedDateFilterOptionName(t, dateDetails.value, dateDetails.name);

    return formatLocalizedCustomDateFilterLabel(t, value);
  };

  return (
    <>
      {values.map((date) => {
        const label = getDateLabel(date);
        return (
          <RemovableChip
            key={date}
            variant="soft"
            label={label}
            ariaLabel={label}
            onRemove={() => handleRemove(date)}
          />
        );
      })}
    </>
  );
});
