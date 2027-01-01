/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useCallback, useId, useMemo, useRef, useState } from "react";
import { observer } from "mobx-react";
// plane imports
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxSearch,
  ComboboxTrigger,
  useFilter,
} from "@makeplane/propel/components/combobox";
import type { ComboboxTriggerWidth } from "@makeplane/propel/components/combobox";
import { Field, FieldHelperText, FieldLabel } from "@makeplane/propel/components/field";
import type { FieldSize } from "@makeplane/propel/components/field";
import { FieldControlContent, FieldLabelGroup } from "@makeplane/propel/elements/field";
import {
  COMBOBOX_A11Y_POPUP_ATTR,
  ComboboxDismissA11y,
  SELECT_OPTION_ROW_HEIGHT,
  VirtualListBody,
} from "@plane/blocks/select";
import type { SelectVirtualizer } from "@plane/blocks/select";
import { useTranslation } from "@plane/i18n";
import { cn } from "@plane/utils";
// hooks
import useTimezone from "@/hooks/use-timezone";

/** The searchable option shape `useTimezone` emits, plus the plain-text label Propel rows need. */
type TTimezoneOption = {
  value: string;
  label: string;
  query: string;
};

const getTimezoneValue = (option: TTimezoneOption) => option.value;
const getOptionLabel = (option: TTimezoneOption) => option.label;
const noopLoadMore = () => {};

type TTimezoneSelect = {
  value: string | undefined;
  onChange: (value: string) => void;
  error?: boolean;
  errorMessage?: string;
  fieldLabel?: string;
  label?: string;
  size?: FieldSize;
  width?: ComboboxTriggerWidth;
  className?: string;
  /** @deprecated No effect: the Propel trigger owns its chrome. Kept until call sites drop it. */
  buttonClassName?: string;
  /** @deprecated No effect: the panel width follows the trigger. Kept until call sites drop it. */
  optionsClassName?: string;
  disabled?: boolean;
};

export const TimezoneSelect = observer(function TimezoneSelect(props: TTimezoneSelect) {
  // props
  const {
    value,
    onChange,
    error = false,
    errorMessage,
    fieldLabel,
    label,
    size = "lg",
    width,
    className = "",
    disabled = false,
  } = props;
  // hooks
  const { t } = useTranslation();
  const { contains } = useFilter();
  const { disabled: isDisabled, timezones } = useTimezone();
  const labelId = useId();
  const triggerId = useId();
  const [searchQuery, setSearchQuery] = useState("");
  const virtualizerRef = useRef<SelectVirtualizer | null>(null);
  // derived values
  const isSelectDisabled = Boolean(isDisabled) || disabled;
  const options: TTimezoneOption[] = useMemo(
    () =>
      timezones.map((option) => ({
        value: option.value,
        label: option.displayLabel,
        query: option.query,
      })),
    [timezones]
  );

  const filteredOptions = useMemo(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return options;
    return options.filter((option) => contains(option.query, trimmed));
  }, [options, searchQuery, contains]);

  const selectedOption = useMemo(
    () => (value ? options.find((option) => option.value === value) : undefined),
    [options, value]
  );

  const effectiveLabel = label ?? t("common.select_timezone");
  const placeholder = label ?? t("common.select_timezone");
  const searchLabel = t("common.search.label");
  const resolvedError = errorMessage ?? (error ? true : undefined);
  const triggerValue = value ? (selectedOption?.label ?? value) : placeholder;

  const handleItemHighlighted = useCallback((_item: unknown, details: { index: number; reason: string }) => {
    if (details.reason !== "keyboard" && details.reason !== "none") return;
    const virtualizer = virtualizerRef.current;
    if (!virtualizer) return;
    if (details.index < 0 || details.index >= virtualizer.options.count) return;
    queueMicrotask(() => virtualizer.scrollToIndex(details.index, { align: "auto" }));
  }, []);

  const handleInputValueChange = useCallback((next: string, details: { reason: string }) => {
    if (details.reason === "input-change") {
      setSearchQuery(next);
      return;
    }
    if (details.reason === "input-clear" || details.reason === "item-press") {
      setSearchQuery("");
    }
  }, []);

  return (
    <div className={cn("w-full", className)}>
      <Field size={size} disabled={isSelectDisabled} invalid={resolvedError != null || undefined}>
        <Combobox<string, false>
          items={filteredOptions}
          filter={null}
          virtualized
          disabled={isSelectDisabled}
          value={value ?? null}
          onValueChange={(nextValue) => {
            if (nextValue !== null) onChange(nextValue);
          }}
          inputValue={searchQuery}
          onInputValueChange={handleInputValueChange}
          onOpenChange={(open) => {
            if (!open) setSearchQuery("");
          }}
          onItemHighlighted={handleItemHighlighted}
        >
          {fieldLabel !== undefined ? (
            <FieldLabelGroup orientation="vertical">
              <FieldLabel id={labelId} size={size} inset={false} htmlFor={triggerId}>
                {fieldLabel}
              </FieldLabel>
            </FieldLabelGroup>
          ) : null}
          <FieldControlContent orientation="vertical" size={size}>
            <ComboboxTrigger
              id={triggerId}
              size={size}
              width={width}
              placeholder={placeholder}
              aria-label={effectiveLabel}
            >
              {triggerValue}
            </ComboboxTrigger>
            <FieldHelperText size={size} error={resolvedError} />
          </FieldControlContent>
          <ComboboxContent
            {...{ [COMBOBOX_A11Y_POPUP_ATTR]: "" }}
            aria-labelledby={fieldLabel !== undefined ? labelId : undefined}
            aria-label={fieldLabel === undefined ? effectiveLabel : undefined}
            sizing={width === "fit" ? "auto-fixed" : "anchor-fixed"}
            search={<ComboboxSearch aria-label={searchLabel} placeholder={searchLabel} />}
          >
            <ComboboxDismissA11y label={t("close")} />
            <ComboboxEmpty>{filteredOptions.length === 0 ? t("common.search.no_matches_found") : null}</ComboboxEmpty>
            <VirtualListBody<TTimezoneOption>
              items={filteredOptions}
              estimateItemSize={SELECT_OPTION_ROW_HEIGHT}
              hasMore={false}
              onLoadMore={noopLoadMore}
              loader={null}
              listLabel={effectiveLabel}
              virtualizerRef={virtualizerRef}
              getOptionValue={getTimezoneValue}
              getOptionLabel={getOptionLabel}
              multiple={false}
            />
          </ComboboxContent>
        </Combobox>
      </Field>
    </div>
  );
});
