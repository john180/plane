/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createInstance } from "i18next";
import ICU from "i18next-icu";
import resourcesToBackend from "i18next-resources-to-backend";
import { describe, expect, it } from "vitest";
import { FALLBACK_LANGUAGE, LANGUAGE_BY_TAG } from "../constants/language";
import { NAMESPACES } from "../constants/namespaces";
import { i18nInstance, setLanguage } from "./index";

const LOCALES_DIR = path.resolve(__dirname, "../locales");
const REPO_ROOT = path.resolve(__dirname, "../../../..");
const BACKEND_TIMEZONE_PATH = path.join(REPO_ROOT, "apps/api/plane/app/views/timezone/base.py");
const TIMEZONE_HELPER_PATH = path.join(REPO_ROOT, "apps/web/helpers/timezone-i18n.helper.ts");
const POWER_K_SEARCH_PATH = path.join(REPO_ROOT, "apps/web/components/power-k/ui/renderer/bilingual-search.ts");

type TTimezoneRecord = {
  value: string;
  label: string;
  utc_offset: string;
  gmt_offset: string;
};

type TLocalizedTimezoneOption = {
  value: string;
  label: string;
  utcOffset: string;
  gmtOffset: string;
  displayLabel: string;
  query: string;
  keywords: string[];
};

type TTimezoneHelperModule = {
  TIMEZONE_LOCATION_KEY_BY_IANA: ReadonlyMap<string, string>;
  groupTimezones: (timezones: TTimezoneRecord[]) => Array<{
    value: string;
    utc_offset: string;
    gmt_offset: string;
    rawLabel: string;
    rawLabels: string[];
  }>;
  getLocalizedTimezoneLabel: (
    ianaValue: string,
    fallbackLabel: string,
    t: (key: string, params?: Record<string, unknown>) => string
  ) => string;
  buildTimezoneOptions: (
    timezones: TTimezoneRecord[] | undefined,
    t: (key: string, params?: Record<string, unknown>) => string
  ) => TLocalizedTimezoneOption[];
};

type TPowerKSearchModule = {
  filterPowerKCommand: (i18nValue: string, search: string, keywords?: string[]) => number;
};

function flattenObject(obj: Record<string, unknown>, prefix = ""): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      Object.assign(result, flattenObject(value as Record<string, unknown>, fullKey));
    } else if (typeof value === "string") {
      result[fullKey] = value;
    }
  }
  return result;
}

/**
 * Parse `timezone_locations` tuples directly from `apps/api/plane/app/views/timezone/base.py`.
 */
function parseBackendTimezoneLocations(): Array<{ label: string; value: string; offsetHint: string }> {
  const source = fs.readFileSync(BACKEND_TIMEZONE_PATH, "utf-8");
  const startIdx = source.indexOf("timezone_locations = [");
  const endIdx = source.indexOf("        ]", startIdx);
  if (startIdx === -1 || endIdx === -1) {
    throw new Error("Could not locate timezone_locations in backend base.py");
  }

  const block = source.slice(startIdx, endIdx);
  const tupleRegex = /\(\s*"([^"]+)"\s*,\s*"([^"]+)"\s*,?\s*\)\s*,?\s*#\s*(UTC[+-]\d{2}:\d{2})/g;
  const entries: Array<{ label: string; value: string; offsetHint: string }> = [];

  for (const match of block.matchAll(tupleRegex)) {
    entries.push({
      label: match[1]!,
      value: match[2]!,
      offsetHint: match[3]!,
    });
  }

  return entries;
}

function buildSimulatedBackendPayload(
  entries: Array<{ label: string; value: string; offsetHint: string }>
): TTimezoneRecord[] {
  const rows = entries.map((entry) => {
    const signAndTime = entry.offsetHint.slice(3); // e.g. "-09:30" or "+05:45"
    const numericOffset = Number(signAndTime.replace(":", ""));
    return {
      offset: numericOffset,
      utc_offset: `UTC${signAndTime}`,
      gmt_offset: `GMT${signAndTime}`,
      value: entry.value,
      label: entry.label,
    };
  });

  // Match backend base.py sort: key=lambda x: (x["offset"], x["label"])
  rows.sort((a, b) => a.offset - b.offset || (a.label < b.label ? -1 : a.label > b.label ? 1 : 0));

  return rows.map(({ utc_offset, gmt_offset, value, label }) => ({
    utc_offset,
    gmt_offset,
    value,
    label,
  }));
}

async function loadHelper(): Promise<TTimezoneHelperModule> {
  return (await import(pathToFileURL(TIMEZONE_HELPER_PATH).href)) as TTimezoneHelperModule;
}

async function loadPowerKSearch(): Promise<TPowerKSearchModule> {
  return (await import(pathToFileURL(POWER_K_SEARCH_PATH).href)) as TPowerKSearchModule;
}

const translate = (key: string, params?: Record<string, unknown>): string =>
  params === undefined ? String(i18nInstance.t(key)) : String(i18nInstance.t(key, params));

describe("Batch W: timezone selector localization and multi-alias search regression", () => {
  const backendEntries = parseBackendTimezoneLocations();
  const backendPayload = buildSimulatedBackendPayload(backendEntries);
  const enTimezone = flattenObject(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "en/timezone.json"), "utf-8")) as Record<string, unknown>
  );
  const zhTimezone = flattenObject(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "zh-CN/timezone.json"), "utf-8")) as Record<string, unknown>
  );

  it("registers the dedicated timezone namespace with strict en and zh-CN parity", () => {
    expect(NAMESPACES).toContain("timezone");

    const enKeys = Object.keys(enTimezone).toSorted();
    const zhKeys = Object.keys(zhTimezone).toSorted();
    expect(zhKeys).toEqual(enKeys);
    // 118 IANA locations + 1 UTC location + 1 UTC search alias + 2 search_aliases = 122 keys
    expect(enKeys).toHaveLength(122);

    for (const key of zhKeys) {
      expect(zhTimezone[key]!.trim().length, `zh-CN value empty for ${key}`).toBeGreaterThan(0);
    }
  });

  it("covers all 125 backend entries and all 118 stable IANA identifiers", async () => {
    const helper = await loadHelper();

    expect(backendEntries).toHaveLength(125);
    const uniqueIanaValues = [...new Set(backendEntries.map((entry) => entry.value))];
    expect(uniqueIanaValues).toHaveLength(118);

    await setLanguage("en");
    const enOptions = helper.buildTimezoneOptions(backendPayload, translate);
    // 118 unique IANA timezones + 1 standalone UTC
    expect(enOptions).toHaveLength(119);
    expect(enOptions.at(-1)?.value).toBe("UTC");

    await setLanguage("zh-CN");
    const zhOptions = helper.buildTimezoneOptions(backendPayload, translate);
    expect(zhOptions).toHaveLength(119);
    expect(zhOptions.at(-1)?.value).toBe("UTC");

    const zhByValue = new Map(zhOptions.map((option) => [option.value, option]));
    const enByValue = new Map(enOptions.map((option) => [option.value, option]));

    for (const ianaValue of uniqueIanaValues) {
      const i18nKey = helper.TIMEZONE_LOCATION_KEY_BY_IANA.get(ianaValue);
      expect(i18nKey, `Missing IANA mapping for ${ianaValue}`).toBeDefined();

      const enOpt = enByValue.get(ianaValue);
      const zhOpt = zhByValue.get(ianaValue);
      expect(enOpt, `Missing en option for ${ianaValue}`).toBeDefined();
      expect(zhOpt, `Missing zh-CN option for ${ianaValue}`).toBeDefined();
      expect(enOpt!.label).not.toBe(i18nKey);
      expect(zhOpt!.label).not.toBe(i18nKey);
      // Every zh-CN location must contain at least one CJK character
      expect(
        /[\u4e00-\u9fff]/.test(zhOpt!.label),
        `Expected zh-CN CJK label for ${ianaValue}, got "${zhOpt!.label}"`
      ).toBe(true);
      expect(zhOpt!.displayLabel).toBe(`${zhOpt!.utcOffset} ${zhOpt!.label}`);
    }

    // Specific contract checks
    expect(enByValue.get("Asia/Shanghai")?.label).toBe("Beijing");
    expect(zhByValue.get("Asia/Shanghai")?.label).toBe("北京");
    expect(zhByValue.get("Asia/Hong_Kong")?.label).toBe("香港");
    expect(zhByValue.get("America/Los_Angeles")?.label).toBe("美国和加拿大太平洋时间");

    await setLanguage("en");
  });

  it("merges the 5 duplicate IANA identifiers while preserving cities, aliases, semantics, and order", async () => {
    const helper = await loadHelper();

    await setLanguage("zh-CN");
    const zhOptions = helper.buildTimezoneOptions(backendPayload, translate);
    const zhByValue = new Map(zhOptions.map((option) => [option.value, option]));

    // 1. America/Caracas: Caracas, Caracas (Old Venezuela Time)
    const caracas = zhByValue.get("America/Caracas")!;
    expect(caracas.label).toBe("加拉加斯、加拉加斯（旧委内瑞拉时间）");
    expect(caracas.query).toContain("Caracas (Old Venezuela Time)");
    expect(caracas.query).toContain("America/Caracas");

    // 2. Africa/Lagos: Lagos, West Central Africa
    const lagos = zhByValue.get("Africa/Lagos")!;
    expect(lagos.label).toBe("拉各斯、中非西部");
    expect(lagos.query).toContain("West Central Africa");
    expect(lagos.query).toContain("Lagos");

    // 3. Asia/Karachi: Islamabad, Karachi
    const karachi = zhByValue.get("Asia/Karachi")!;
    expect(karachi.label).toBe("伊斯兰堡、卡拉奇");
    expect(karachi.query).toContain("Islamabad");
    expect(karachi.query).toContain("Karachi");

    // 4. Asia/Kolkata: Chennai, Kolkata, Mumbai, New Delhi
    const kolkata = zhByValue.get("Asia/Kolkata")!;
    expect(kolkata.label).toBe("钦奈、加尔各答、孟买、新德里");
    expect(kolkata.query).toContain("Chennai");
    expect(kolkata.query).toContain("Kolkata");
    expect(kolkata.query).toContain("Mumbai");
    expect(kolkata.query).toContain("New Delhi");

    // 5. Pacific/Auckland: Auckland, Wellington
    const auckland = zhByValue.get("Pacific/Auckland")!;
    expect(auckland.label).toBe("奥克兰、惠灵顿");
    expect(auckland.query).toContain("Auckland");
    expect(auckland.query).toContain("Wellington");

    // Verify original order is preserved relative to grouped backend payload
    const groupedOrder = helper.groupTimezones(backendPayload).map((item) => item.value);
    expect(zhOptions.slice(0, -1).map((item) => item.value)).toEqual(groupedOrder);

    await setLanguage("en");
  });

  it("handles names with parentheses, commas, apostrophes, negative half-hour offsets, and 45-minute offsets", async () => {
    const helper = await loadHelper();

    const edgePayload: TTimezoneRecord[] = [
      {
        value: "Pacific/Marquesas",
        label: "Marquesas Islands",
        utc_offset: "UTC-09:30",
        gmt_offset: "GMT-09:30",
      },
      {
        value: "America/St_Johns",
        label: "Newfoundland Time (Canada)",
        utc_offset: "UTC-03:30",
        gmt_offset: "GMT-03:30",
      },
      {
        value: "America/Mexico_City",
        label: "Guadalajara, Mexico City, Monterrey",
        utc_offset: "UTC-06:00",
        gmt_offset: "GMT-06:00",
      },
      {
        value: "Europe/Paris",
        label: "Central European Time (Berlin, Rome, Paris)",
        utc_offset: "UTC+01:00",
        gmt_offset: "GMT+01:00",
      },
      {
        value: "Asia/Kathmandu",
        label: "Kathmandu",
        utc_offset: "UTC+05:45",
        gmt_offset: "GMT+05:45",
      },
      {
        value: "Asia/Yangon",
        label: "Yangon (Rangoon)",
        utc_offset: "UTC+06:30",
        gmt_offset: "GMT+06:30",
      },
      {
        value: "Australia/Eucla",
        label: "Eucla",
        utc_offset: "UTC+08:45",
        gmt_offset: "GMT+08:45",
      },
      {
        value: "Pacific/Chatham",
        label: "Chatham Islands",
        utc_offset: "UTC+12:45",
        gmt_offset: "GMT+12:45",
      },
      {
        value: "Pacific/Tongatapu",
        label: "Nuku'alofa",
        utc_offset: "UTC+13:00",
        gmt_offset: "GMT+13:00",
      },
    ];

    await setLanguage("zh-CN");
    const options = helper.buildTimezoneOptions(edgePayload, translate);
    const byValue = new Map(options.map((option) => [option.value, option]));

    // Negative half-hour offsets preserved verbatim
    expect(byValue.get("Pacific/Marquesas")?.utcOffset).toBe("UTC-09:30");
    expect(byValue.get("Pacific/Marquesas")?.gmtOffset).toBe("GMT-09:30");
    expect(byValue.get("Pacific/Marquesas")?.displayLabel).toBe("UTC-09:30 马克萨斯群岛");

    expect(byValue.get("America/St_Johns")?.utcOffset).toBe("UTC-03:30");
    expect(byValue.get("America/St_Johns")?.displayLabel).toBe("UTC-03:30 加拿大纽芬兰时间");

    // 45-minute offsets preserved verbatim
    expect(byValue.get("Asia/Kathmandu")?.utcOffset).toBe("UTC+05:45");
    expect(byValue.get("Asia/Kathmandu")?.displayLabel).toBe("UTC+05:45 加德满都");
    expect(byValue.get("Australia/Eucla")?.utcOffset).toBe("UTC+08:45");
    expect(byValue.get("Australia/Eucla")?.displayLabel).toBe("UTC+08:45 尤克拉");
    expect(byValue.get("Pacific/Chatham")?.utcOffset).toBe("UTC+12:45");
    expect(byValue.get("Pacific/Chatham")?.displayLabel).toBe("UTC+12:45 查塔姆群岛");

    // Names with commas, parentheses, and apostrophes preserved without truncation
    expect(byValue.get("America/Mexico_City")?.displayLabel).toBe("UTC-06:00 瓜达拉哈拉、墨西哥城、蒙特雷");
    expect(byValue.get("Europe/Paris")?.displayLabel).toBe("UTC+01:00 中欧时间（柏林、罗马、巴黎）");
    expect(byValue.get("Asia/Yangon")?.label).toBe("仰光");
    expect(byValue.get("Asia/Yangon")?.displayLabel).toBe("UTC+06:30 仰光");
    expect(byValue.get("Asia/Yangon")?.keywords).toContain("Yangon");
    expect(byValue.get("Asia/Yangon")?.keywords).toContain("Rangoon");
    expect(byValue.get("Pacific/Tongatapu")?.displayLabel).toBe("UTC+13:00 努库阿洛法");

    await setLanguage("en");
  });

  it("falls back safely for unknown timezone values and prototype-like keys without English-label lookup", async () => {
    const helper = await loadHelper();

    await setLanguage("zh-CN");
    const customPayload: TTimezoneRecord[] = [
      // Known IANA value with mutated English label: must still localize via stable IANA value
      {
        value: "Asia/Shanghai",
        label: "Custom English Label",
        utc_offset: "UTC+08:00",
        gmt_offset: "GMT+08:00",
      },
      // Unknown IANA value
      {
        value: "Mars/Olympus_Mons",
        label: "Olympus Mons",
        utc_offset: "UTC+00:00",
        gmt_offset: "GMT+00:00",
      },
      // Duplicate unknown IANA value
      {
        value: "Custom/Dual_City",
        label: "Alpha",
        utc_offset: "UTC+02:00",
        gmt_offset: "GMT+02:00",
      },
      {
        value: "Custom/Dual_City",
        label: "Beta",
        utc_offset: "UTC+02:00",
        gmt_offset: "GMT+02:00",
      },
      // Prototype-like keys
      {
        value: "constructor",
        label: "Constructor Zone",
        utc_offset: "UTC+00:00",
        gmt_offset: "GMT+00:00",
      },
      {
        value: "__proto__",
        label: "",
        utc_offset: "UTC+00:00",
        gmt_offset: "GMT+00:00",
      },
    ];

    const options = helper.buildTimezoneOptions(customPayload, translate);
    const byValue = new Map(options.map((option) => [option.value, option]));

    expect(byValue.get("Asia/Shanghai")?.label).toBe("北京");
    expect(byValue.get("Mars/Olympus_Mons")?.displayLabel).toBe("UTC+00:00 Olympus Mons");
    expect(byValue.get("Custom/Dual_City")?.displayLabel).toBe("UTC+02:00 Alpha, Beta");
    expect(byValue.get("constructor")?.displayLabel).toBe("UTC+00:00 Constructor Zone");
    expect(byValue.get("__proto__")?.displayLabel).toBe("UTC+00:00 __proto__");

    await setLanguage("en");
  });

  it("supports bidirectional search on English cold start without ICU zh-CN cache poisoning and across en -> zh-CN -> en", async () => {
    const helper = await loadHelper();
    const { filterPowerKCommand } = await loadPowerKSearch();

    // Fresh i18next + ICU instance cold-starting in English with zh-CN NOT loaded yet
    const coldI18n = createInstance();
    await coldI18n
      .use(ICU)
      .use(
        resourcesToBackend((language: string, namespace: string) => {
          const resolvedLanguage = LANGUAGE_BY_TAG.get(language) ?? FALLBACK_LANGUAGE;
          return import(`../locales/${resolvedLanguage}/${namespace}.json`);
        })
      )
      .init({
        lng: "en",
        fallbackLng: FALLBACK_LANGUAGE,
        supportedLngs: [...LANGUAGE_BY_TAG.keys()],
        ns: ["timezone"],
        defaultNS: "timezone",
        keySeparator: ".",
        nsSeparator: false,
        interpolation: { escapeValue: false },
        returnNull: false,
        returnEmptyString: false,
      });

    expect(coldI18n.hasResourceBundle("zh-CN", "timezone")).toBe(false);

    const coldTranslate = (key: string, params?: Record<string, unknown>): string =>
      params === undefined ? String(coldI18n.t(key)) : String(coldI18n.t(key, params));

    // 1. English cold start: every one of the 118 IANA options + UTC must be searchable in Chinese
    const coldEnOptions = helper.buildTimezoneOptions(backendPayload, coldTranslate);
    expect(coldEnOptions).toHaveLength(119);
    // Must NOT have loaded zh-CN bundle or invoked cross-language t(key, { lng: "zh-CN" })
    expect(coldI18n.hasResourceBundle("zh-CN", "timezone")).toBe(false);

    for (const option of coldEnOptions.slice(0, -1)) {
      expect(
        /[\u4e00-\u9fff]/.test(option.query),
        `Expected Chinese search alias on English cold start for ${option.value}, got query="${option.query}"`
      ).toBe(true);
    }

    const coldEnShanghai = coldEnOptions.find((option) => option.value === "Asia/Shanghai")!;
    const coldEnYangon = coldEnOptions.find((option) => option.value === "Asia/Yangon")!;
    const coldEnUtc = coldEnOptions.find((option) => option.value === "UTC")!;

    expect(coldEnShanghai.displayLabel).toBe("UTC+08:00 Beijing");
    for (const term of ["北京", "上海", "Beijing", "Shanghai", "Asia/Shanghai", "UTC+08:00", "GMT+08:00"]) {
      expect(coldEnShanghai.query.toLowerCase()).toContain(term.toLowerCase());
      expect(filterPowerKCommand(coldEnShanghai.value, term, coldEnShanghai.keywords)).toBe(1);
    }

    expect(coldEnYangon.displayLabel).toBe("UTC+06:30 Yangon (Rangoon)");
    for (const term of ["仰光", "Yangon", "Rangoon", "Asia/Yangon", "UTC+06:30"]) {
      expect(coldEnYangon.query.toLowerCase()).toContain(term.toLowerCase());
      expect(filterPowerKCommand(coldEnYangon.value, term, coldEnYangon.keywords)).toBe(1);
    }

    expect(coldEnUtc.displayLabel).toBe("UTC");
    for (const term of ["UTC", "Coordinated Universal Time", "协调世界时"]) {
      expect(coldEnUtc.query.toLowerCase()).toContain(term.toLowerCase());
      expect(filterPowerKCommand(coldEnUtc.value, term, coldEnUtc.keywords)).toBe(1);
    }

    // 2. Switch cold instance to zh-CN: verify NO ICU English fallback was cached
    await coldI18n.changeLanguage("zh-CN");
    const coldZhOptions = helper.buildTimezoneOptions(backendPayload, coldTranslate);
    for (const option of coldZhOptions.slice(0, -1)) {
      expect(
        /[\u4e00-\u9fff]/.test(option.label),
        `ICU cache regression: expected Chinese label after switching to zh-CN for ${option.value}, got "${option.label}"`
      ).toBe(true);
    }
    expect(coldZhOptions.find((option) => option.value === "Asia/Yangon")?.displayLabel).toBe("UTC+06:30 仰光");
    expect(coldZhOptions.find((option) => option.value === "Asia/Shanghai")?.displayLabel).toBe("UTC+08:00 北京");

    // 3. Switch back to en on shared i18nInstance and verify en -> zh-CN -> en bidirectional search
    await setLanguage("zh-CN");
    const zhOptions = helper.buildTimezoneOptions(backendPayload, translate);
    const zhShanghai = zhOptions.find((option) => option.value === "Asia/Shanghai")!;
    const zhYangon = zhOptions.find((option) => option.value === "Asia/Yangon")!;
    const zhKolkata = zhOptions.find((option) => option.value === "Asia/Kolkata")!;
    const zhUtc = zhOptions.find((option) => option.value === "UTC")!;

    expect(zhShanghai.displayLabel).toBe("UTC+08:00 北京");
    expect(zhYangon.displayLabel).toBe("UTC+06:30 仰光");
    expect(zhUtc.displayLabel).toBe("UTC");

    for (const term of ["北京", "上海", "Beijing", "Shanghai", "Asia/Shanghai", "shanghai", "UTC+08:00", "GMT+08:00"]) {
      expect(zhShanghai.query.toLowerCase()).toContain(term.toLowerCase());
      expect(filterPowerKCommand(zhShanghai.value, term, zhShanghai.keywords)).toBe(1);
    }

    for (const term of ["仰光", "Yangon", "Rangoon", "Asia/Yangon", "UTC+06:30", "GMT+06:30"]) {
      expect(zhYangon.query.toLowerCase()).toContain(term.toLowerCase());
      expect(filterPowerKCommand(zhYangon.value, term, zhYangon.keywords)).toBe(1);
    }

    for (const term of ["新德里", "孟买", "New Delhi", "Mumbai", "Asia/Kolkata", "UTC+05:30"]) {
      expect(zhKolkata.query.toLowerCase()).toContain(term.toLowerCase());
      expect(filterPowerKCommand(zhKolkata.value, term, zhKolkata.keywords)).toBe(1);
    }

    for (const term of ["UTC", "utc", "Coordinated Universal Time", "协调世界时"]) {
      expect(zhUtc.query.toLowerCase()).toContain(term.toLowerCase());
      expect(filterPowerKCommand(zhUtc.value, term, zhUtc.keywords)).toBe(1);
    }

    // Switch back to en: all 118 options + UTC must still support Chinese search
    await setLanguage("en");
    const enOptionsAgain = helper.buildTimezoneOptions(backendPayload, translate);
    expect(enOptionsAgain.find((option) => option.value === "Asia/Shanghai")?.displayLabel).toBe("UTC+08:00 Beijing");
    expect(enOptionsAgain.find((option) => option.value === "America/Los_Angeles")?.displayLabel).toBe(
      "UTC-08:00 Pacific Time (US and Canada)"
    );
    for (const option of enOptionsAgain.slice(0, -1)) {
      expect(
        /[\u4e00-\u9fff]/.test(option.query),
        `Expected Chinese search alias after switching back to en for ${option.value}, got query="${option.query}"`
      ).toBe(true);
    }
    const enShanghaiAgain = enOptionsAgain.find((option) => option.value === "Asia/Shanghai")!;
    const enUtcAgain = enOptionsAgain.find((option) => option.value === "UTC")!;
    expect(enShanghaiAgain.query).toContain("北京");
    expect(enShanghaiAgain.query).toContain("上海");
    expect(filterPowerKCommand(enShanghaiAgain.value, "上海", enShanghaiAgain.keywords)).toBe(1);
    expect(enUtcAgain.query).toContain("协调世界时");
    expect(filterPowerKCommand(enUtcAgain.value, "协调世界时", enUtcAgain.keywords)).toBe(1);
  });
});
