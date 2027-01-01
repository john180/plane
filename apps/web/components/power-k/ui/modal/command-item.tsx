/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import React from "react";
import { Command } from "cmdk";

import { TickOutline } from "@makeplane/propel/icons";
import { Tooltip } from "@makeplane/propel/components/tooltip";
// plane imports
import { cn } from "@plane/utils";
// local imports
import { KeySequenceBadge, ShortcutBadge } from "./command-item-shortcut-badge";

type Props = {
  icon?: React.ComponentType<{ className?: string }>;
  iconNode?: React.ReactNode;
  isDisabled?: boolean;
  isSelected?: boolean;
  keySequence?: string;
  /** Translated connector rendered between the keys of `keySequence` */
  keySequenceSeparator?: string;
  label: string | React.ReactNode;
  onSelect: () => void;
  shortcut?: string;
  value?: string;
  keywords?: string[];
  /** Full text shown in a tooltip when the label is truncated. */
  tooltipContent?: string;
};

export function PowerKModalCommandItem(props: Props) {
  const {
    icon: Icon,
    iconNode,
    isDisabled,
    isSelected,
    keySequence,
    keySequenceSeparator = "",
    label,
    onSelect,
    shortcut,
    value,
    keywords,
    tooltipContent,
  } = props;

  // cmdk@1.1.1 only updates an item's registered `{ value, keywords }` when `value`
  // changes. When bilingual keywords arrive asynchronously after mount while `label`
  // and `value` stay unchanged, keying `Command.Item` on the normalized keywords
  // forces cmdk to re-register the updated keywords and re-filter immediately.
  // Passing `resolvedValue` ensures cmdk can still score a remounting item while a
  // search query is already active (when `Command.Item` initially returns `null` and
  // has no DOM `textContent` yet).
  const resolvedValue = value ?? (typeof label === "string" ? label : undefined);
  const keywordsKey = keywords?.length ? keywords.join("\u0000") : "";

  return (
    <Command.Item
      key={keywordsKey}
      value={resolvedValue}
      keywords={keywords}
      onSelect={onSelect}
      className="focus:outline-none"
      disabled={isDisabled}
    >
      <div
        className={cn("flex min-w-0 flex-1 items-center gap-2 text-secondary", {
          "opacity-70": isDisabled,
        })}
      >
        {Icon && <Icon className="size-3.5 shrink-0" />}
        {iconNode && <div className="flex shrink-0">{iconNode}</div>}
        {tooltipContent ? (
          <Tooltip label={tooltipContent} side="bottom" align="start">
            <div className="min-w-0 truncate">{label}</div>
          </Tooltip>
        ) : (
          <div className="min-w-0 truncate">{label}</div>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {isSelected && <TickOutline className="size-3 shrink-0 text-secondary" />}
        {keySequence && <KeySequenceBadge sequence={keySequence} separator={keySequenceSeparator} />}
        {shortcut && <ShortcutBadge shortcut={shortcut} />}
      </div>
    </Command.Item>
  );
}
