/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useTranslation } from "@plane/i18n";
import { observer } from "mobx-react";
// plane imports
import { DATE_BEFORE_FILTER_OPTIONS } from "@plane/constants";
// local imports
import { localizeDateFilterOptions } from "@/components/issues/issue-layouts/filters/i18n-helpers";
import { DateFilterSubmenu, isCustomDateFilterValue } from "./date-filter-submenu";

type Props = {
  appliedFilters: string[] | null;
  handleUpdate: (val: string | string[]) => void;
};

export const FilterCreatedDate = observer(function FilterCreatedDate(props: Props) {
  const { t } = useTranslation();
  const { appliedFilters, handleUpdate } = props;

  return (
    <DateFilterSubmenu
      label={t("created_date")}
      options={localizeDateFilterOptions(t, DATE_BEFORE_FILTER_OPTIONS)}
      appliedFilters={appliedFilters}
      onToggleOption={handleUpdate}
      onSelectCustomRange={handleUpdate}
      // the store toggles each value it receives, so sending the custom values drops them
      onClearCustomRange={() => handleUpdate((appliedFilters ?? []).filter(isCustomDateFilterValue))}
    />
  );
});
