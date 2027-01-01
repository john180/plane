/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
// plane constants
import {
  DATE_AFTER_FILTER_OPTIONS,
  DATE_BEFORE_FILTER_OPTIONS,
  PROJECT_CREATED_AT_FILTER_OPTIONS,
} from "@plane/constants";
import { useTranslation } from "@plane/i18n";
// helpers
import { renderFormattedDate, capitalizeFirstLetter } from "@plane/utils";
import { RemovableChip } from "@/components/common/removable-chip";

const BUILT_IN_DATE_FILTER_OPTIONS = [
  ...DATE_BEFORE_FILTER_OPTIONS,
  ...DATE_AFTER_FILTER_OPTIONS,
  ...PROJECT_CREATED_AT_FILTER_OPTIONS,
];

type Props = {
  editable: boolean | undefined;
  handleRemove: (val: string) => void;
  values: string[];
};

export const AppliedDateFilters = observer(function AppliedDateFilters(props: Props) {
  const { editable, handleRemove, values } = props;
  const { t } = useTranslation();

  const getDateLabel = (value: string): string => {
    let dateLabel = "";

    const dateDetails = BUILT_IN_DATE_FILTER_OPTIONS.find((d) => d.value === value);

    if (dateDetails) dateLabel = t(dateDetails.i18n_name);
    else {
      const dateParts = value.split(";");

      if (dateParts.length === 2) {
        const [date, time] = dateParts;
        const formattedDate = renderFormattedDate(date) ?? "";

        if (time === "after") dateLabel = t("reporting.filters.after_date", { date: formattedDate });
        else if (time === "before") dateLabel = t("reporting.filters.before_date", { date: formattedDate });
        else dateLabel = `${capitalizeFirstLetter(time)} ${formattedDate}`;
      }
    }

    return dateLabel;
  };

  return (
    <>
      {values.map((date) => {
        const dateLabel = getDateLabel(date);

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
