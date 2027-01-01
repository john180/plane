/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { renderFormattedDate, renderFormattedDateWithoutYear, renderFormattedPayloadDate } from "./datetime";

const originalDocument = globalThis.document;

function setDocumentLang(lang: string) {
  (globalThis as unknown as { document: { documentElement: { lang: string } } }).document = {
    documentElement: { lang },
  };
}

afterEach(() => {
  if (originalDocument === undefined) {
    delete (globalThis as unknown as { document?: unknown }).document;
  } else {
    (globalThis as unknown as { document: Document }).document = originalDocument;
  }
});

describe("datetime localization and serialization stability", () => {
  it("formats explicit date-fns tokens in zh-CN when document lang is zh-CN", () => {
    setDocumentLang("zh-CN");
    const sampleDate = "2026-03-15";

    const withShortMonth = renderFormattedDate(sampleDate, "MMM dd, yyyy");
    const withFullMonth = renderFormattedDate(sampleDate, "MMMM yyyy");
    const withWeekday = renderFormattedDate(sampleDate, "EEE");

    assert.ok(withShortMonth && /3月|三月/.test(withShortMonth), `Expected Chinese month, got: ${withShortMonth}`);
    assert.ok(withFullMonth && /三月|3月/.test(withFullMonth), `Expected Chinese full month, got: ${withFullMonth}`);
    assert.ok(withWeekday && /周日|星期日/.test(withWeekday), `Expected Chinese weekday, got: ${withWeekday}`);
    assert.doesNotMatch(withShortMonth, /\bMar\b/);
    assert.doesNotMatch(withFullMonth, /\bMarch\b/);
  });

  it("formats explicit date-fns tokens in en-US when document lang is en", () => {
    setDocumentLang("en");
    const sampleDate = "2026-03-15";

    assert.equal(renderFormattedDate(sampleDate, "MMM dd, yyyy"), "Mar 15, 2026");
    assert.equal(renderFormattedDate(sampleDate, "MMMM yyyy"), "March 2026");
    assert.equal(renderFormattedDate(sampleDate, "EEE"), "Sun");
  });

  it("switches default formatted date and date without year between en and zh-CN", () => {
    const sampleDate = "2026-03-15";

    setDocumentLang("en");
    assert.match(renderFormattedDate(sampleDate) ?? "", /Mar 15, 2026/);
    assert.match(renderFormattedDateWithoutYear(sampleDate), /Mar 15/);

    setDocumentLang("zh-CN");
    assert.match(renderFormattedDate(sampleDate) ?? "", /2026年3月15日/);
    assert.match(renderFormattedDateWithoutYear(sampleDate), /3月15日/);
  });

  it("keeps renderFormattedPayloadDate ISO yyyy-MM-dd regardless of locale", () => {
    const sampleDate = new Date(2026, 2, 15);

    setDocumentLang("en");
    assert.equal(renderFormattedPayloadDate(sampleDate), "2026-03-15");

    setDocumentLang("zh-CN");
    assert.equal(renderFormattedPayloadDate(sampleDate), "2026-03-15");
  });
});
