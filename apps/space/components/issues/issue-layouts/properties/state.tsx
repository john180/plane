/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
// plane imports
import { StateSelect } from "@plane/blocks/property-select";
import type { StateOption } from "@plane/blocks/property-select";
import type { SelectVariant } from "@plane/blocks/select";
import { useTranslation } from "@plane/i18n";
import { cn } from "@plane/utils";
// helpers
import { READ_ONLY_SELECT_CLASSNAME, toSinglePage } from "@/helpers/select.helper";
// hooks
import { useStates } from "@/hooks/store/use-state";

type Props = {
  stateId: string | undefined;
  variant?: SelectVariant;
  className?: string;
};

/** The work item state as a read-only `StateSelect` chip. */
export const IssueBlockState = observer(function IssueBlockState(props: Props) {
  const { stateId, variant = "pill-md", className } = props;
  // i18n
  const { t } = useTranslation();
  // store hooks
  const { sortedStates, getStateById } = useStates();
  // derived values
  const state = getStateById(stateId);
  if (!state) return null;

  const value: StateOption = {
    id: state.id,
    name: state.name,
    color: state.color,
    group: state.group,
    default_state_key: state.default_state_key,
  };
  const stateOptions: StateOption[] | undefined = sortedStates?.map((item) => ({
    id: item.id,
    name: item.name,
    color: item.color,
    group: item.group,
    default_state_key: item.default_state_key,
  }));

  return (
    <StateSelect
      getValues={() => toSinglePage(stateOptions)}
      value={value}
      onChange={() => {}}
      variant={variant}
      className={cn(READ_ONLY_SELECT_CLASSNAME, className)}
      tooltip={{ heading: t("common.state") }}
      disabled
    />
  );
});
