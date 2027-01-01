/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { formatDateWithTimeZoneParts, TIMEZONE_PARTS_FORMAT_OPTIONS } from "./use-timezone-converter.utils";

const currentDir = dirname(fileURLToPath(import.meta.url));

function buildFormatter(timeZone: string | undefined): Intl.DateTimeFormat | null {
  if (!timeZone) return null;
  try {
    return new Intl.DateTimeFormat("en-US", {
      ...TIMEZONE_PARTS_FORMAT_OPTIONS,
      timeZone,
    });
  } catch {
    return null;
  }
}

describe("useTimeZoneConverter cycle date formatting via Intl timeZone numeric parts", () => {
  it("formats cross-day cycle start and end dates accurately across timezones and locale switches", () => {
    const shanghaiFormatter = buildFormatter("Asia/Shanghai");
    const laFormatter = buildFormatter("America/Los_Angeles");
    const kolkataFormatter = buildFormatter("Asia/Kolkata");

    // Cycle start/end timestamps that cross calendar days in different user timezones
    const cycleStart = "2027-01-01T20:00:00Z";
    const cycleEnd = "2027-01-15T02:00:00Z";

    // Asia/Shanghai (UTC+8): 2027-01-02 04:00 -> 2027-01-15 10:00
    assert.equal(formatDateWithTimeZoneParts(cycleStart, shanghaiFormatter, "MMM dd, yyyy", "zh-CN"), "2027年1月2日");
    assert.equal(formatDateWithTimeZoneParts(cycleStart, shanghaiFormatter, "MMM dd, yyyy", "en"), "Jan 02, 2027");
    assert.equal(formatDateWithTimeZoneParts(cycleEnd, shanghaiFormatter, "MMM dd, yyyy", "zh-CN"), "2027年1月15日");
    assert.equal(formatDateWithTimeZoneParts(cycleEnd, shanghaiFormatter, "MMM dd, yyyy", "en"), "Jan 15, 2027");

    // America/Los_Angeles (UTC-8): 2027-01-01T02:00:00Z -> 2026-12-31 18:00 (cross-year & cross-day)
    assert.equal(
      formatDateWithTimeZoneParts("2027-01-01T02:00:00Z", laFormatter, "MMM dd, yyyy", "zh-CN"),
      "2026年12月31日"
    );
    assert.equal(
      formatDateWithTimeZoneParts("2027-01-01T02:00:00Z", laFormatter, "MMM dd, yyyy", "en"),
      "Dec 31, 2026"
    );

    // Asia/Kolkata (UTC+5:30): 2027-01-01T19:00:00Z -> 2027-01-02 00:30
    assert.equal(
      formatDateWithTimeZoneParts("2027-01-01T19:00:00Z", kolkataFormatter, "MMM dd, yyyy", "zh-CN"),
      "2027年1月2日"
    );
    assert.equal(
      formatDateWithTimeZoneParts("2027-01-01T19:00:00Z", kolkataFormatter, "MMM dd, yyyy", "en"),
      "Jan 02, 2027"
    );
  });

  it("preserves explicit numeric format tokens while switching locales", () => {
    const shanghaiFormatter = buildFormatter("Asia/Shanghai");
    assert.equal(
      formatDateWithTimeZoneParts("2027-01-01T20:00:00Z", shanghaiFormatter, "yyyy/MM/dd", "zh-CN"),
      "2027/01/02"
    );
    assert.equal(
      formatDateWithTimeZoneParts("2027-01-01T20:00:00Z", shanghaiFormatter, "dd/MM/yyyy", "zh-CN"),
      "02/01/2027"
    );
    assert.equal(
      formatDateWithTimeZoneParts("2027-01-01T20:00:00Z", shanghaiFormatter, "MM/dd/yyyy", "en"),
      "01/02/2027"
    );
  });

  it("handles invalid date strings, empty inputs, and invalid timezones safely without throwing", () => {
    const shanghaiFormatter = buildFormatter("Asia/Shanghai");
    const invalidTzFormatter = buildFormatter("Invalid/Timezone");

    assert.equal(invalidTzFormatter, null);
    assert.equal(formatDateWithTimeZoneParts("", shanghaiFormatter, "MMM dd, yyyy", "zh-CN"), undefined);
    assert.equal(formatDateWithTimeZoneParts("not-a-date", shanghaiFormatter, "MMM dd, yyyy", "zh-CN"), undefined);
    assert.equal(formatDateWithTimeZoneParts("2027-99-99", shanghaiFormatter, "MMM dd, yyyy", "en"), undefined);
    assert.equal(
      formatDateWithTimeZoneParts("2027-01-01T20:00:00Z", invalidTzFormatter, "MMM dd, yyyy", "zh-CN"),
      undefined
    );
    assert.equal(formatDateWithTimeZoneParts("2027-01-01T20:00:00Z", null, "MMM dd, yyyy", "en"), undefined);
  });

  it("does not parse en-US locale strings in renderFormattedDateInUserTimezone while keeping getProjectUTCOffset intact", () => {
    const hookSource = readFileSync(resolve(currentDir, "use-timezone-converter.tsx"), "utf8");
    const renderFnSection = hookSource.slice(
      hookSource.indexOf("renderFormattedDateInUserTimezone"),
      hookSource.indexOf("getProjectUTCOffset")
    );
    assert.ok(!renderFnSection.includes('toLocaleString("en-US"'));
    assert.ok(hookSource.includes("useMemo"));
    assert.ok(hookSource.includes("formatDateWithTimeZoneParts"));
    assert.ok(hookSource.includes("getProjectUTCOffset"));
    assert.ok(hookSource.includes("isProjectTimeZoneDifferent"));
  });
});
