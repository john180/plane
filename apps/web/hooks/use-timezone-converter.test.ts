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
import {
  createTimeZonePartsFormatter,
  formatDateRangeWithTimeZoneParts,
  formatDateWithTimeZoneParts,
  getTimeZoneUTCOffset,
} from "./use-timezone-converter.utils";

const currentDir = dirname(fileURLToPath(import.meta.url));

describe("useTimeZoneConverter cycle date formatting and UTC offset via Intl numeric parts", () => {
  it("formats cross-day cycle start and end dates accurately across timezones and locale switches", () => {
    const shanghaiFormatter = createTimeZonePartsFormatter("Asia/Shanghai");
    const laFormatter = createTimeZonePartsFormatter("America/Los_Angeles");
    const kolkataFormatter = createTimeZonePartsFormatter("Asia/Kolkata");
    const euclaFormatter = createTimeZonePartsFormatter("Australia/Eucla");
    const kiritimatiFormatter = createTimeZonePartsFormatter("Pacific/Kiritimati");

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

    // Australia/Eucla (UTC+8:45) and Pacific/Kiritimati (UTC+14:00)
    assert.equal(
      formatDateWithTimeZoneParts("2027-01-01T15:30:00Z", euclaFormatter, "MMM dd, yyyy", "zh-CN"),
      "2027年1月2日"
    );
    assert.equal(
      formatDateWithTimeZoneParts("2027-01-01T10:30:00Z", kiritimatiFormatter, "MMM dd, yyyy", "zh-CN"),
      "2027年1月2日"
    );
  });

  it("preserves explicit numeric format tokens while switching locales", () => {
    const shanghaiFormatter = createTimeZonePartsFormatter("Asia/Shanghai");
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
    const shanghaiFormatter = createTimeZonePartsFormatter("Asia/Shanghai");
    const invalidTzFormatter = createTimeZonePartsFormatter("Invalid/Timezone");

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

  it("formats cycle tooltip date ranges cleanly and returns undefined for missing/invalid dates or timezones", () => {
    const shanghaiFormatter = createTimeZonePartsFormatter("Asia/Shanghai");
    const invalidTzFormatter = createTimeZonePartsFormatter("Invalid/Timezone");

    assert.equal(
      formatDateRangeWithTimeZoneParts(
        "2027-01-01T20:00:00Z",
        "2027-01-15T02:00:00Z",
        shanghaiFormatter,
        "MMM dd, yyyy",
        "zh-CN"
      ),
      "2027年1月2日 → 2027年1月15日"
    );
    assert.equal(
      formatDateRangeWithTimeZoneParts(
        "2027-01-01T20:00:00Z",
        "2027-01-15T02:00:00Z",
        shanghaiFormatter,
        "MMM dd, yyyy",
        "en"
      ),
      "Jan 02, 2027 → Jan 15, 2027"
    );

    // Missing/invalid dates or missing/invalid timezone return undefined (never "undefined → undefined")
    assert.equal(
      formatDateRangeWithTimeZoneParts(null, "2027-01-15T02:00:00Z", shanghaiFormatter, "MMM dd, yyyy", "zh-CN"),
      undefined
    );
    assert.equal(
      formatDateRangeWithTimeZoneParts("2027-01-01T20:00:00Z", undefined, shanghaiFormatter, "MMM dd, yyyy", "zh-CN"),
      undefined
    );
    assert.equal(
      formatDateRangeWithTimeZoneParts("not-a-date", "2027-01-15T02:00:00Z", shanghaiFormatter, "MMM dd, yyyy", "en"),
      undefined
    );
    assert.equal(
      formatDateRangeWithTimeZoneParts(
        "2027-01-01T20:00:00Z",
        "2027-01-15T02:00:00Z",
        invalidTzFormatter,
        "MMM dd, yyyy",
        "zh-CN"
      ),
      undefined
    );
    assert.equal(
      formatDateRangeWithTimeZoneParts("2027-01-01T20:00:00Z", "2027-01-15T02:00:00Z", null, "MMM dd, yyyy", "en"),
      undefined
    );
  });

  it("computes UTC offset via numeric parts with zero-offset hiding, ±HH:mm, DST, and invalid timezone safety", () => {
    const winterDate = new Date("2027-01-15T12:00:00.789Z");
    const summerDate = new Date("2027-07-15T12:00:00.789Z");

    // Zero UTC offset is hidden (returns undefined)
    assert.equal(getTimeZoneUTCOffset(createTimeZonePartsFormatter("UTC"), winterDate), undefined);
    assert.equal(getTimeZoneUTCOffset(createTimeZonePartsFormatter("Etc/UTC"), summerDate), undefined);

    // DST-observing timezones
    assert.equal(getTimeZoneUTCOffset(createTimeZonePartsFormatter("Europe/London"), winterDate), undefined);
    assert.equal(getTimeZoneUTCOffset(createTimeZonePartsFormatter("Europe/London"), summerDate), "UTC +01:00");
    assert.equal(getTimeZoneUTCOffset(createTimeZonePartsFormatter("America/Los_Angeles"), winterDate), "UTC -08:00");
    assert.equal(getTimeZoneUTCOffset(createTimeZonePartsFormatter("America/Los_Angeles"), summerDate), "UTC -07:00");

    // Fixed, half-hour, 45-minute, and +14:00 offsets
    assert.equal(getTimeZoneUTCOffset(createTimeZonePartsFormatter("Asia/Shanghai"), winterDate), "UTC +08:00");
    assert.equal(getTimeZoneUTCOffset(createTimeZonePartsFormatter("Asia/Kolkata"), winterDate), "UTC +05:30");
    assert.equal(getTimeZoneUTCOffset(createTimeZonePartsFormatter("Australia/Eucla"), winterDate), "UTC +08:45");
    assert.equal(getTimeZoneUTCOffset(createTimeZonePartsFormatter("Pacific/Kiritimati"), winterDate), "UTC +14:00");

    // Invalid or missing timezone never throws
    assert.equal(getTimeZoneUTCOffset(createTimeZonePartsFormatter("Invalid/Timezone"), winterDate), undefined);
    assert.equal(getTimeZoneUTCOffset(createTimeZonePartsFormatter(undefined), winterDate), undefined);
    assert.equal(getTimeZoneUTCOffset(null, winterDate), undefined);
  });

  it("removes all toLocaleString('en-US') parsing from useTimeZoneConverter and guards both cycle tooltip components", () => {
    const hookSource = readFileSync(resolve(currentDir, "use-timezone-converter.tsx"), "utf8");
    assert.ok(!hookSource.includes('toLocaleString("en-US"'));
    assert.ok(hookSource.includes("useMemo"));
    assert.ok(hookSource.includes("formatDateWithTimeZoneParts"));
    assert.ok(hookSource.includes("formatDateRangeWithTimeZoneParts"));
    assert.ok(hookSource.includes("getTimeZoneUTCOffset"));
    assert.ok(hookSource.includes("isProjectTimeZoneDifferent"));

    const sidebarHeaderSource = readFileSync(
      resolve(currentDir, "../components/cycles/analytics-sidebar/sidebar-header.tsx"),
      "utf8"
    );
    assert.ok(sidebarHeaderSource.includes("renderFormattedDateRangeInUserTimezone"));
    assert.ok(sidebarHeaderSource.includes("showTooltip={Boolean(userTimezoneDateRange)}"));

    const listItemActionSource = readFileSync(
      resolve(currentDir, "../components/cycles/list/cycle-list-item-action.tsx"),
      "utf8"
    );
    assert.ok(listItemActionSource.includes("renderFormattedDateRangeInUserTimezone"));
    assert.ok(
      listItemActionSource.includes(
        "const showUserTimezoneTooltip = isProjectTimeZoneDifferent() && Boolean(userTimezoneDateRange)"
      )
    );
  });
});
