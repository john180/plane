/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { SPREADSHEET_PROPERTY_DETAILS } from "@plane/constants";
import type { IIssueDisplayProperties } from "@plane/types";

type TTranslateFn = (key: string) => string;

type TSpreadsheetSortDirectionKeys = {
  asc: string;
  desc: string;
};

const SPREADSHEET_SORT_DIRECTION_I18N_KEYS: Partial<
  Record<keyof IIssueDisplayProperties, TSpreadsheetSortDirectionKeys>
> = {
  created_on: {
    asc: "spreadsheet_sort.direction.new",
    desc: "spreadsheet_sort.direction.old",
  },
  due_date: {
    asc: "spreadsheet_sort.direction.new",
    desc: "spreadsheet_sort.direction.old",
  },
  start_date: {
    asc: "spreadsheet_sort.direction.new",
    desc: "spreadsheet_sort.direction.old",
  },
  updated_on: {
    asc: "spreadsheet_sort.direction.new",
    desc: "spreadsheet_sort.direction.old",
  },
  estimate: {
    asc: "spreadsheet_sort.direction.low",
    desc: "spreadsheet_sort.direction.high",
  },
  priority: {
    asc: "spreadsheet_sort.direction.none",
    desc: "spreadsheet_sort.direction.urgent",
  },
  link: {
    asc: "spreadsheet_sort.direction.most",
    desc: "spreadsheet_sort.direction.least",
  },
  attachment_count: {
    asc: "spreadsheet_sort.direction.most",
    desc: "spreadsheet_sort.direction.least",
  },
  sub_issue_count: {
    asc: "spreadsheet_sort.direction.most",
    desc: "spreadsheet_sort.direction.least",
  },
};

function hasOwn(target: object, key: PropertyKey): boolean {
  return Object.prototype.hasOwnProperty.call(target, key);
}

/**
 * Resolves localized sort-direction endpoint labels for spreadsheet column header menus
 * by stable property key and direction without mutating constants or sort keys.
 */
export function getSpreadsheetSortDirectionLabel(
  property: keyof IIssueDisplayProperties,
  direction: "asc" | "desc",
  t: TTranslateFn
): string {
  if (typeof property !== "string" || property.length === 0) return "";
  if (hasOwn(SPREADSHEET_SORT_DIRECTION_I18N_KEYS, property)) {
    const directionKeys = SPREADSHEET_SORT_DIRECTION_I18N_KEYS[property];
    const i18nKey = directionKeys?.[direction];
    if (typeof i18nKey === "string" && i18nKey.length > 0) {
      const translated = t(i18nKey);
      return typeof translated === "string" ? translated : "";
    }
  }
  if (hasOwn(SPREADSHEET_PROPERTY_DETAILS, property)) {
    const propertyDetails = SPREADSHEET_PROPERTY_DETAILS[property];
    if (!propertyDetails) return "";
    const label = direction === "asc" ? propertyDetails.ascendingOrderTitle : propertyDetails.descendingOrderTitle;
    return typeof label === "string" ? label : "";
  }
  return "";
}
