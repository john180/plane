/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useTranslation } from "@plane/i18n";
import { observer } from "mobx-react";
import { STATE_GROUPS } from "@plane/constants";
import { StateGroupIcon } from "@plane/blocks/icons";
// components
import { FilterSubmenu } from "@/components/common/filters/filter-submenu";
import { getLocalizedStateGroupLabel } from "../../i18n-helpers";

type Props = {
  appliedFilters: string[] | null;
  handleUpdate: (val: string) => void;
};

export const FilterStateGroup = observer(function FilterStateGroup(props: Props) {
  const { t } = useTranslation();
  const { appliedFilters, handleUpdate } = props;
  const options = Object.values(STATE_GROUPS).map((stateGroup) => ({
    value: stateGroup.key,
    label: getLocalizedStateGroupLabel(t, stateGroup.key, stateGroup.label),
    icon: <StateGroupIcon stateGroup={stateGroup.key} />,
  }));

  return (
    <FilterSubmenu
      label={t("common.state_group")}
      options={options}
      appliedFilters={appliedFilters}
      onToggle={handleUpdate}
    />
  );
});
