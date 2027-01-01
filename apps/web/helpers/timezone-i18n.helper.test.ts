/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { TTimezoneObject } from "@plane/types";
import enTimezone from "../../../packages/i18n/src/locales/en/timezone.json";
import zhTimezone from "../../../packages/i18n/src/locales/zh-CN/timezone.json";
import { buildTimezoneOptions, getLocalizedTimezoneLabel, groupTimezones } from "./timezone-i18n.helper";

function resolveKey(root: Record<string, unknown>, key: string): string | undefined {
  const value = key.split(".").reduce<unknown>((acc, segment) => {
    if (acc && typeof acc === "object" && Object.prototype.hasOwnProperty.call(acc, segment)) {
      return (acc as Record<string, unknown>)[segment];
    }
    return undefined;
  }, root);
  return typeof value === "string" ? value : undefined;
}

function createTranslator(locale: "en" | "zh-CN") {
  const primary = (locale === "zh-CN" ? zhTimezone : enTimezone) as Record<string, unknown>;
  const english = enTimezone as Record<string, unknown>;

  return (key: string, params?: Record<string, unknown>): string => {
    const resource = params?.lng === "en" ? english : primary;
    return resolveKey(resource, key) ?? key;
  };
}

describe("timezone-i18n.helper", () => {
  const sampleBackendTimezones: TTimezoneObject[] = [
    {
      value: "Pacific/Marquesas",
      label: "Marquesas Islands",
      utc_offset: "UTC-09:30",
      gmt_offset: "GMT-09:30",
    },
    {
      value: "America/Los_Angeles",
      label: "Pacific Time (US and Canada)",
      utc_offset: "UTC-08:00",
      gmt_offset: "GMT-08:00",
    },
    {
      value: "America/Caracas",
      label: "Caracas",
      utc_offset: "UTC-04:00",
      gmt_offset: "GMT-04:00",
    },
    {
      value: "America/Caracas",
      label: "Caracas (Old Venezuela Time)",
      utc_offset: "UTC-04:00",
      gmt_offset: "GMT-04:00",
    },
    {
      value: "Asia/Kolkata",
      label: "Chennai",
      utc_offset: "UTC+05:30",
      gmt_offset: "GMT+05:30",
    },
    {
      value: "Asia/Kolkata",
      label: "Kolkata",
      utc_offset: "UTC+05:30",
      gmt_offset: "GMT+05:30",
    },
    {
      value: "Asia/Kolkata",
      label: "Mumbai",
      utc_offset: "UTC+05:30",
      gmt_offset: "GMT+05:30",
    },
    {
      value: "Asia/Kolkata",
      label: "New Delhi",
      utc_offset: "UTC+05:30",
      gmt_offset: "GMT+05:30",
    },
    {
      value: "Asia/Kathmandu",
      label: "Kathmandu",
      utc_offset: "UTC+05:45",
      gmt_offset: "GMT+05:45",
    },
    {
      value: "Asia/Shanghai",
      label: "Beijing",
      utc_offset: "UTC+08:00",
      gmt_offset: "GMT+08:00",
    },
  ];

  it("groups duplicate IANA values while preserving order and raw offsets", () => {
    const grouped = groupTimezones(sampleBackendTimezones);
    assert.deepEqual(
      grouped.map((item) => item.value),
      ["Pacific/Marquesas", "America/Los_Angeles", "America/Caracas", "Asia/Kolkata", "Asia/Kathmandu", "Asia/Shanghai"]
    );

    const kolkata = grouped.find((item) => item.value === "Asia/Kolkata");
    assert.equal(kolkata?.rawLabel, "Chennai, Kolkata, Mumbai, New Delhi");
    assert.deepEqual(kolkata?.rawLabels, ["Chennai", "Kolkata", "Mumbai", "New Delhi"]);
  });

  it("builds localized structured options with multi-alias search across en -> zh-CN -> en", () => {
    const enOptions = buildTimezoneOptions(sampleBackendTimezones, createTranslator("en"));
    const zhOptions = buildTimezoneOptions(sampleBackendTimezones, createTranslator("zh-CN"));

    assert.equal(enOptions.find((item) => item.value === "Asia/Shanghai")?.displayLabel, "UTC+08:00 Beijing");
    assert.equal(zhOptions.find((item) => item.value === "Asia/Shanghai")?.displayLabel, "UTC+08:00 北京");
    assert.equal(zhOptions.find((item) => item.value === "Pacific/Marquesas")?.displayLabel, "UTC-09:30 马克萨斯群岛");
    assert.equal(zhOptions.find((item) => item.value === "Asia/Kathmandu")?.displayLabel, "UTC+05:45 加德满都");
    assert.equal(
      zhOptions.find((item) => item.value === "America/Caracas")?.displayLabel,
      "UTC-04:00 加拉加斯、加拉加斯（旧委内瑞拉时间）"
    );
    assert.equal(
      zhOptions.find((item) => item.value === "Asia/Kolkata")?.displayLabel,
      "UTC+05:30 钦奈、加尔各答、孟买、新德里"
    );

    const zhShanghai = zhOptions.find((item) => item.value === "Asia/Shanghai");
    assert.ok(zhShanghai?.query.includes("北京"));
    assert.ok(zhShanghai?.query.includes("Beijing"));
    assert.ok(zhShanghai?.query.includes("Asia/Shanghai"));
    assert.ok(zhShanghai?.query.includes("GMT+08:00"));
    assert.ok(zhShanghai?.query.includes("UTC+08:00"));

    const zhUtc = zhOptions.at(-1);
    assert.equal(zhUtc?.value, "UTC");
    assert.equal(zhUtc?.displayLabel, "UTC");
    assert.ok(zhUtc?.query.includes("协调世界时"));
    assert.ok(zhUtc?.query.toLowerCase().includes("coordinated universal time"));
  });

  it("safely falls back for unknown timezone values and prototype keys", () => {
    const zhT = createTranslator("zh-CN");
    assert.equal(getLocalizedTimezoneLabel("Mars/Olympus", "Olympus Mons", zhT), "Olympus Mons");
    assert.equal(getLocalizedTimezoneLabel("constructor", "Constructor Zone", zhT), "Constructor Zone");
    assert.equal(getLocalizedTimezoneLabel("__proto__", "", zhT), "__proto__");
  });
});
