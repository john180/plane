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
import { RemovableChip } from "@/components/common/removable-chip";
import { getAppliedDateFilterLabel } from "./date-utils";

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

  return (
    <>
      {values.map((date) => {
        const dateLabel = getAppliedDateFilterLabel(date, t, BUILT_IN_DATE_FILTER_OPTIONS);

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
