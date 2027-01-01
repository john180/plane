/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  formatDateRange,
  renderFormattedDate,
  renderFormattedDateTime,
  renderFormattedDateWithoutYear,
  renderFormattedMonthYear,
  renderFormattedPayloadDate,
  renderFormattedTime,
} from "./datetime";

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
    assert.equal(renderFormattedPayloadDate(new Date(2024, 1, 29)), "2024-02-29");
    assert.equal(renderFormattedPayloadDate(new Date(2028, 1, 29)), "2028-02-29");
  });

  it("falls back to active locale instead of hardcoded en-US when formatToken throws", () => {
    setDocumentLang("zh-CN");
    const zhFallback = renderFormattedDate("2027-01-02", "MM-DD-YYYY");
    assert.equal(zhFallback, "2027年1月2日");

    setDocumentLang("en");
    const enFallback = renderFormattedDate("2027-01-02", "MM-DD-YYYY");
    assert.equal(enFallback, "Jan 2, 2027");

    // Explicit locale overrides document.lang even on error fallback
    assert.equal(renderFormattedDate("2027-01-02", "MM-DD-YYYY", "zh-CN"), "2027年1月2日");
  });

  it("formats default MMM dd, yyyy naturally in zh-CN while preserving explicit numeric formats and en", () => {
    assert.equal(renderFormattedDate("2027-01-02", "MMM dd, yyyy", "zh-CN"), "2027年1月2日");
    assert.equal(renderFormattedDate("2024-02-29", "MMM dd, yyyy", "zh-CN"), "2024年2月29日");
    assert.equal(renderFormattedDate("2028-02-29", "MMM dd, yyyy", "zh-CN"), "2028年2月29日");
    assert.equal(renderFormattedDate("2027-01-02", "MMM dd, yyyy", "en"), "Jan 02, 2027");
    assert.equal(renderFormattedDate("2027-01-02", "dd/MM/yyyy", "zh-CN"), "02/01/2027");
    assert.equal(renderFormattedDate("2027-01-02", "MM/dd/yyyy", "zh-CN"), "01/02/2027");
    assert.equal(renderFormattedDate("2027-01-02", "yyyy/MM/dd", "zh-CN"), "2027/01/02");
  });

  it("formats cross-year month-year, audit date-time, and merged date ranges in zh-CN and en", () => {
    assert.equal(renderFormattedMonthYear("2026-01-15", "zh-CN"), "2026年1月");
    assert.equal(renderFormattedMonthYear("2026-01-15", "en"), "Jan, 2026");

    const auditInstant = new Date(2027, 0, 2, 15, 5);
    assert.equal(renderFormattedDateTime(auditInstant, "MMM d, yyyy h:mma", "zh-CN"), "2027年1月2日 下午3:05");
    assert.equal(renderFormattedDateTime(auditInstant, "MMM d, yyyy h:mma", "en"), "Jan 2, 2027 3:05PM");

    assert.equal(formatDateRange(new Date(2025, 5, 10), new Date(2025, 5, 10), "zh-CN"), "2025年6月10日");
    assert.equal(formatDateRange(new Date(2025, 5, 10), new Date(2025, 5, 24), "zh-CN"), "2025年6月10日 - 24日");
    assert.equal(formatDateRange(new Date(2025, 0, 24), new Date(2025, 1, 2), "zh-CN"), "2025年1月24日 - 2月2日");
    assert.equal(
      formatDateRange(new Date(2024, 11, 24), new Date(2025, 0, 2), "zh-CN"),
      "2024年12月24日 - 2025年1月2日"
    );
    assert.equal(formatDateRange(new Date(2025, 5, 10), null, "zh-CN"), "2025年6月10日");
    assert.equal(formatDateRange(null, new Date(2025, 5, 24), "zh-CN"), "2025年6月24日");
  });

  it("preserves cross-day timezone conversion when formatting in user timezone across zh-CN and en", () => {
    const shanghaiConverted = new Date(
      new Date("2027-01-01T20:00:00Z").toLocaleString("en-US", { timeZone: "Asia/Shanghai" })
    );
    assert.equal(renderFormattedDate(shanghaiConverted, "MMM dd, yyyy", "zh-CN"), "2027年1月2日");
    assert.equal(renderFormattedDate(shanghaiConverted, "MMM dd, yyyy", "en"), "Jan 02, 2027");
    assert.equal(renderFormattedDate(shanghaiConverted, "yyyy/MM/dd", "zh-CN"), "2027/01/02");

    const laConverted = new Date(
      new Date("2027-01-01T02:00:00Z").toLocaleString("en-US", { timeZone: "America/Los_Angeles" })
    );
    assert.equal(renderFormattedDate(laConverted, "MMM dd, yyyy", "zh-CN"), "2026年12月31日");
    assert.equal(renderFormattedDate(laConverted, "MMM dd, yyyy", "en"), "Dec 31, 2026");
  });

  it("works in SSR without document and preserves English fallback, audit fallback, and time formatters", () => {
    delete (globalThis as unknown as { document?: unknown }).document;

    // SSR default falls back to en-US when no document and no explicit locale
    assert.equal(renderFormattedDate("2027-01-02"), "Jan 2, 2027");
    assert.equal(renderFormattedDate("2027-01-02", "MMM dd, yyyy", "zh-CN"), "2027年1月2日");
    assert.equal(renderFormattedDate("2027-01-02", "MMM dd, yyyy", "fr-FR"), "Jan 02, 2027");
    assert.equal(renderFormattedMonthYear("2027-01-02", "zh-CN"), "2027年1月");
    assert.equal(renderFormattedMonthYear("2027-01-02"), "Jan, 2027");

    // Audit date-time invalid token falls back to active locale formatter
    const sampleInstant = new Date(2027, 0, 2, 15, 5);
    assert.equal(renderFormattedDateTime(sampleInstant, "INVALID-YYYY", "zh-CN"), "2027年1月2日 下午3:05");
    assert.match(renderFormattedDateTime(sampleInstant, "INVALID-YYYY", "en") ?? "", /Jan 2, 2027.*3:05\s*PM/);

    // Hoisted 12h / 24h time formatters
    assert.equal(renderFormattedTime(sampleInstant, "24-hour", "zh-CN"), "15:05");
    assert.equal(renderFormattedTime(sampleInstant, "24-hour", "en"), "15:05");
    assert.match(renderFormattedTime(sampleInstant, "12-hour", "zh-CN"), /下午\s*03:05|下午3:05/);
    assert.match(renderFormattedTime(sampleInstant, "12-hour", "en"), /03:05\s*PM/);
  });
});
