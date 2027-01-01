/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SPREADSHEET_PROPERTY_DETAILS } from "@plane/constants";
import type { IIssueDisplayProperties } from "@plane/types";
import enSpreadsheetSort from "../../../packages/i18n/src/locales/en/spreadsheet-sort.json";
import zhSpreadsheetSort from "../../../packages/i18n/src/locales/zh-CN/spreadsheet-sort.json";
import { getSpreadsheetSortDirectionLabel } from "./spreadsheet-sort-i18n.helper";

function resolveKey(root: Record<string, unknown>, key: string): string | undefined {
  const value = key.split(".").reduce<unknown>((acc, segment) => {
    if (acc && typeof acc === "object" && Object.prototype.hasOwnProperty.call(acc, segment)) {
      return (acc as Record<string, unknown>)[segment];
    }
    return undefined;
  }, root);
  return typeof value === "string" ? value : undefined;
}

function createStrictTranslator(locale: "en" | "zh-CN") {
  const resource = (locale === "zh-CN" ? zhSpreadsheetSort : enSpreadsheetSort) as Record<string, unknown>;
  const calls: string[] = [];

  const t = (key: string): string => {
    calls.push(key);
    assert.equal(typeof key, "string", `Expected string translation key, received ${typeof key}`);
    const resolved = resolveKey(resource, key);
    if (resolved !== undefined) return resolved;
    throw new Error(`Missing translation key in ${locale}: ${key}`);
  };

  return { t, calls };
}

const EXPECTED_DIRECTION_LABELS: Partial<
  Record<keyof IIssueDisplayProperties, { zh: [string, string]; en: [string, string]; usesTranslation: boolean }>
> = {
  assignee: { zh: ["A", "Z"], en: ["A", "Z"], usesTranslation: false },
  created_on: { zh: ["新", "旧"], en: ["New", "Old"], usesTranslation: true },
  due_date: { zh: ["新", "旧"], en: ["New", "Old"], usesTranslation: true },
  estimate: { zh: ["低", "高"], en: ["Low", "High"], usesTranslation: true },
  labels: { zh: ["A", "Z"], en: ["A", "Z"], usesTranslation: false },
  modules: { zh: ["A", "Z"], en: ["A", "Z"], usesTranslation: false },
  cycle: { zh: ["A", "Z"], en: ["A", "Z"], usesTranslation: false },
  priority: { zh: ["无", "紧急"], en: ["None", "Urgent"], usesTranslation: true },
  start_date: { zh: ["新", "旧"], en: ["New", "Old"], usesTranslation: true },
  state: { zh: ["A", "Z"], en: ["A", "Z"], usesTranslation: false },
  updated_on: { zh: ["新", "旧"], en: ["New", "Old"], usesTranslation: true },
  link: { zh: ["多", "少"], en: ["Most", "Least"], usesTranslation: true },
  attachment_count: { zh: ["多", "少"], en: ["Most", "Least"], usesTranslation: true },
  sub_issue_count: { zh: ["多", "少"], en: ["Most", "Least"], usesTranslation: true },
};

describe("spreadsheet-sort-i18n.helper", () => {
  it("resolves all 14 spreadsheet columns across zh-CN -> en -> zh-CN without mutating constants", () => {
    const properties = Object.keys(SPREADSHEET_PROPERTY_DETAILS) as (keyof IIssueDisplayProperties)[];
    assert.equal(properties.length, 14);

    const zh = createStrictTranslator("zh-CN");
    const en = createStrictTranslator("en");

    for (const property of properties) {
      const expected = EXPECTED_DIRECTION_LABELS[property];
      assert.ok(expected, `Missing expected mapping for property: ${property}`);

      const zhCallsBefore = zh.calls.length;
      assert.equal(getSpreadsheetSortDirectionLabel(property, "asc", zh.t), expected.zh[0]);
      assert.equal(getSpreadsheetSortDirectionLabel(property, "desc", zh.t), expected.zh[1]);
      assert.equal(zh.calls.length - zhCallsBefore, expected.usesTranslation ? 2 : 0);

      const enCallsBefore = en.calls.length;
      assert.equal(getSpreadsheetSortDirectionLabel(property, "asc", en.t), expected.en[0]);
      assert.equal(getSpreadsheetSortDirectionLabel(property, "desc", en.t), expected.en[1]);
      assert.equal(en.calls.length - enCallsBefore, expected.usesTranslation ? 2 : 0);

      // Verify dynamic switch back to zh-CN
      assert.equal(getSpreadsheetSortDirectionLabel(property, "asc", zh.t), expected.zh[0]);
      assert.equal(getSpreadsheetSortDirectionLabel(property, "desc", zh.t), expected.zh[1]);

      // Verify underlying constants remain untouched English strings
      const details = SPREADSHEET_PROPERTY_DETAILS[property];
      assert.ok(details, `Missing SPREADSHEET_PROPERTY_DETAILS entry for property: ${property}`);
      assert.equal(details.ascendingOrderTitle, expected.en[0]);
      assert.equal(details.descendingOrderTitle, expected.en[1]);
    }
  });

  it("returns empty string without calling t for unknown, prototype, or invalid property keys", () => {
    const zh = createStrictTranslator("zh-CN");
    const en = createStrictTranslator("en");
    const invalidProperties: unknown[] = [
      "",
      "unknown_column",
      "constructor",
      "__proto__",
      "toString",
      "valueOf",
      null,
      undefined,
      123,
      {},
    ];

    for (const invalidProperty of invalidProperties) {
      assert.equal(getSpreadsheetSortDirectionLabel(invalidProperty as keyof IIssueDisplayProperties, "asc", zh.t), "");
      assert.equal(
        getSpreadsheetSortDirectionLabel(invalidProperty as keyof IIssueDisplayProperties, "desc", en.t),
        ""
      );
    }

    assert.equal(zh.calls.length, 0);
    assert.equal(en.calls.length, 0);
  });
});
