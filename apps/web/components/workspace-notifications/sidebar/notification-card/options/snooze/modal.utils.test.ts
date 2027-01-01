/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { allTimeIn30MinutesInterval12HoursFormat } from "@plane/constants";
import {
  buildSnoozeDateTime,
  convert12HourTo24Hour,
  filterAvailableSnoozeTimeOptions,
  parseSnoozeTimeTo24Hour,
} from "./modal.utils";

describe("NotificationSnoozeModal 12-hour conversion and option filtering", () => {
  it("converts 12-hour boundary and regular times accurately to 24-hour values", () => {
    assert.equal(convert12HourTo24Hour(12, "AM"), 0);
    assert.equal(convert12HourTo24Hour(1, "AM"), 1);
    assert.equal(convert12HourTo24Hour(9, "AM"), 9);
    assert.equal(convert12HourTo24Hour(11, "AM"), 11);

    assert.equal(convert12HourTo24Hour(12, "PM"), 12);
    assert.equal(convert12HourTo24Hour(1, "PM"), 13);
    assert.equal(convert12HourTo24Hour(3, "PM"), 15);
    assert.equal(convert12HourTo24Hour(11, "PM"), 23);
  });

  it("parses HH:mm with AM/PM and rejects invalid time strings", () => {
    assert.deepEqual(parseSnoozeTimeTo24Hour("12:00", "AM"), { hours: 0, minutes: 0 });
    assert.deepEqual(parseSnoozeTimeTo24Hour("12:30", "AM"), { hours: 0, minutes: 30 });
    assert.deepEqual(parseSnoozeTimeTo24Hour("12:00", "PM"), { hours: 12, minutes: 0 });
    assert.deepEqual(parseSnoozeTimeTo24Hour("12:30", "PM"), { hours: 12, minutes: 30 });
    assert.deepEqual(parseSnoozeTimeTo24Hour("09:30", "AM"), { hours: 9, minutes: 30 });
    assert.deepEqual(parseSnoozeTimeTo24Hour("03:30", "PM"), { hours: 15, minutes: 30 });
    assert.deepEqual(parseSnoozeTimeTo24Hour("11:30", "PM"), { hours: 23, minutes: 30 });

    assert.equal(parseSnoozeTimeTo24Hour("", "AM"), null);
    assert.equal(parseSnoozeTimeTo24Hour("00:00", "AM"), null);
    assert.equal(parseSnoozeTimeTo24Hour("13:00", "PM"), null);
    assert.equal(parseSnoozeTimeTo24Hour("12:60", "PM"), null);
    assert.equal(parseSnoozeTimeTo24Hour("not-a-time", "AM"), null);
  });

  it("builds snooze submission Date with 12 AM as 00:xx and 12 PM as 12:xx while preserving minutes", () => {
    const baseDate = new Date(2027, 0, 2, 0, 0, 0, 0);

    const midnight = buildSnoozeDateTime(baseDate, "12:00", "AM");
    assert.ok(midnight);
    assert.equal(midnight.getHours(), 0);
    assert.equal(midnight.getMinutes(), 0);

    const midnightHalf = buildSnoozeDateTime(baseDate, "12:30", "AM");
    assert.ok(midnightHalf);
    assert.equal(midnightHalf.getHours(), 0);
    assert.equal(midnightHalf.getMinutes(), 30);

    const noon = buildSnoozeDateTime(baseDate, "12:00", "PM");
    assert.ok(noon);
    assert.equal(noon.getHours(), 12);
    assert.equal(noon.getMinutes(), 0);

    const noonHalf = buildSnoozeDateTime(baseDate, "12:30", "PM");
    assert.ok(noonHalf);
    assert.equal(noonHalf.getHours(), 12);
    assert.equal(noonHalf.getMinutes(), 30);

    const earlyMorning = buildSnoozeDateTime(baseDate, "01:00", "AM");
    assert.ok(earlyMorning);
    assert.equal(earlyMorning.getHours(), 1);
    assert.equal(earlyMorning.getMinutes(), 0);

    const morning = buildSnoozeDateTime(baseDate, "09:30", "AM");
    assert.ok(morning);
    assert.equal(morning.getHours(), 9);
    assert.equal(morning.getMinutes(), 30);

    const earlyAfternoon = buildSnoozeDateTime(baseDate, "01:00", "PM");
    assert.ok(earlyAfternoon);
    assert.equal(earlyAfternoon.getHours(), 13);
    assert.equal(earlyAfternoon.getMinutes(), 0);

    const afternoon = buildSnoozeDateTime(baseDate, "03:30", "PM");
    assert.ok(afternoon);
    assert.equal(afternoon.getHours(), 15);
    assert.equal(afternoon.getMinutes(), 30);

    const lateNight = buildSnoozeDateTime(baseDate, "11:30", "PM");
    assert.ok(lateNight);
    assert.equal(lateNight.getHours(), 23);
    assert.equal(lateNight.getMinutes(), 30);

    const fromIsoDate = buildSnoozeDateTime("2027-01-02", "12:30", "PM");
    assert.ok(fromIsoDate);
    assert.equal(fromIsoDate.getHours(), 12);
    assert.equal(fromIsoDate.getMinutes(), 30);

    assert.equal(buildSnoozeDateTime(undefined, "12:00", "AM"), undefined);
    assert.equal(buildSnoozeDateTime(baseDate, undefined, "AM"), undefined);
    assert.equal(buildSnoozeDateTime(new Date("invalid"), "12:00", "AM"), undefined);
  });

  it("filters today's available time options consistently with submission 24-hour conversion", () => {
    // Today at 00:15 (12:15 AM)
    const afterMidnight = new Date(2027, 0, 2, 0, 15, 0, 0);
    const amAfterMidnight = filterAvailableSnoozeTimeOptions(
      allTimeIn30MinutesInterval12HoursFormat,
      afterMidnight,
      "AM",
      afterMidnight
    ).map((opt) => opt.value);
    assert.ok(!amAfterMidnight.includes("12:00"));
    assert.equal(amAfterMidnight[0], "12:30");
    assert.equal(amAfterMidnight.length, 23);

    const pmAfterMidnight = filterAvailableSnoozeTimeOptions(
      allTimeIn30MinutesInterval12HoursFormat,
      afterMidnight,
      "PM",
      afterMidnight
    );
    assert.equal(pmAfterMidnight.length, 24);

    // Today at 09:15 (09:15 AM) — 12:00 AM and 12:30 AM are in the past (00:00, 00:30), must be excluded!
    const morningNow = new Date(2027, 0, 2, 9, 15, 0, 0);
    const amMorning = filterAvailableSnoozeTimeOptions(
      allTimeIn30MinutesInterval12HoursFormat,
      morningNow,
      "AM",
      morningNow
    ).map((opt) => opt.value);
    assert.ok(!amMorning.includes("12:00"));
    assert.ok(!amMorning.includes("12:30"));
    assert.ok(!amMorning.includes("09:00"));
    assert.equal(amMorning[0], "09:30");
    assert.deepEqual(amMorning, ["09:30", "10:00", "10:30", "11:00", "11:30"]);

    // Today at 12:15 (12:15 PM) — all AM options are past; 12:00 PM is past; 12:30 PM onwards available
    const afterNoon = new Date(2027, 0, 2, 12, 15, 0, 0);
    const amAfterNoon = filterAvailableSnoozeTimeOptions(
      allTimeIn30MinutesInterval12HoursFormat,
      afterNoon,
      "AM",
      afterNoon
    );
    assert.deepEqual(amAfterNoon, []);

    const pmAfterNoon = filterAvailableSnoozeTimeOptions(
      allTimeIn30MinutesInterval12HoursFormat,
      afterNoon,
      "PM",
      afterNoon
    ).map((opt) => opt.value);
    assert.ok(!pmAfterNoon.includes("12:00"));
    assert.equal(pmAfterNoon[0], "12:30");
    assert.equal(pmAfterNoon.length, 23);

    // Verify exact consistency between filtering and buildSnoozeDateTime across all 48 slots
    const nowMinutes = afterNoon.getHours() * 60 + afterNoon.getMinutes();
    for (const period of ["AM", "PM"] as const) {
      const keptSet = new Set(
        filterAvailableSnoozeTimeOptions(allTimeIn30MinutesInterval12HoursFormat, afterNoon, period, afterNoon).map(
          (opt) => opt.value
        )
      );
      for (const option of allTimeIn30MinutesInterval12HoursFormat) {
        const built = buildSnoozeDateTime(afterNoon, option.value, period);
        assert.ok(built);
        const builtMinutes = built.getHours() * 60 + built.getMinutes();
        assert.equal(keptSet.has(option.value), builtMinutes >= nowMinutes);
      }
    }

    // Future date or undefined date returns all 24 options for both AM and PM
    const tomorrow = new Date(2027, 0, 3, 0, 0, 0, 0);
    assert.equal(
      filterAvailableSnoozeTimeOptions(allTimeIn30MinutesInterval12HoursFormat, tomorrow, "AM", afterNoon).length,
      24
    );
    assert.equal(
      filterAvailableSnoozeTimeOptions(allTimeIn30MinutesInterval12HoursFormat, undefined, "AM", afterNoon).length,
      24
    );
  });
});
