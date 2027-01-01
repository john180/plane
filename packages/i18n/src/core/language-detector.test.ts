/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { describe, expect, it } from "vitest";
import { SUPPORTED_LANGUAGES } from "../constants/language";
import { getMatchingSupportedLanguage, getPreferredLanguage, isSupportedLanguage } from "./language-detector";

describe("isSupportedLanguage", () => {
  it("accepts only en and zh-CN", () => {
    expect(SUPPORTED_LANGUAGES.map((l) => l.value)).toEqual(["en", "zh-CN"]);
    expect(isSupportedLanguage("en")).toBe(true);
    expect(isSupportedLanguage("zh-CN")).toBe(true);

    for (const unsupported of ["fr", "de", "ja", "ua", "uk", "zh-TW", "zh-HK", "zh-cn", "en-US", "", null, undefined]) {
      expect(isSupportedLanguage(unsupported), `expected ${String(unsupported)} to be unsupported`).toBe(false);
    }
  });
});

describe("getMatchingSupportedLanguage", () => {
  it("matches valid Simplified Chinese variants to zh-CN", () => {
    for (const tag of ["zh", "zh-CN", "zh_CN", "zh-cn", "zh-Hans", "zh-Hans-CN", "zh-SG", "zh_SG", "zh-Hans-SG"]) {
      expect(getMatchingSupportedLanguage(tag), `expected ${tag} -> zh-CN`).toBe("zh-CN");
    }
  });

  it("matches valid English variants to en", () => {
    for (const tag of ["en", "EN", "en-US", "en_US", "en-GB", "en-AU", "en-Latn-US"]) {
      expect(getMatchingSupportedLanguage(tag), `expected ${tag} -> en`).toBe("en");
    }
  });

  it("skips Traditional Chinese tags, other languages, and malformed inputs", () => {
    const skippedTags = [
      "zh-TW",
      "zh_TW",
      "zh-HK",
      "zh-MO",
      "zh-Hant",
      "zh-Hant-TW",
      "zh-Hant-HK",
      "zh-Hant-MO",
      "zh-XX",
      "fr",
      "fr-CA",
      "de-DE",
      "es-ES",
      "ja-JP",
      "ko-KR",
      "pt",
      "pt-BR",
      "tr-TR",
      "vi-VN",
      "uk",
      "uk-UA",
      "ua",
      "ru-RU",
      "ka-ge",
      "",
      "   ",
      "en-",
      "en--US",
      "zh-",
      "invalid_tag_that_is_too_long",
      null,
      undefined,
    ];

    for (const tag of skippedTags) {
      expect(getMatchingSupportedLanguage(tag), `expected ${String(tag)} to be skipped`).toBeUndefined();
    }
  });
});

describe("getPreferredLanguage", () => {
  it("prefers a valid stored language over browser languages", () => {
    expect(getPreferredLanguage({ storedLanguage: "zh-CN", browserLanguages: ["en-US"] })).toBe("zh-CN");
    expect(getPreferredLanguage({ storedLanguage: "en", browserLanguages: ["zh-CN"] })).toBe("en");
  });

  it("ignores legacy third-language or invalid stored preferences and falls back to browser languages", () => {
    expect(getPreferredLanguage({ storedLanguage: "fr", browserLanguages: ["zh-CN"] })).toBe("zh-CN");
    expect(getPreferredLanguage({ storedLanguage: "zh-TW", browserLanguages: ["zh-Hans"] })).toBe("zh-CN");
    expect(getPreferredLanguage({ storedLanguage: "de", browserLanguages: ["ja-JP"] })).toBe("en");
    expect(getPreferredLanguage({ storedLanguage: "xx", browserLanguages: ["en-GB"] })).toBe("en");
  });

  it("selects the first supported language in browser preference order", () => {
    expect(getPreferredLanguage({ browserLanguages: ["fr-FR", "zh-TW", "zh-CN", "en-US"] })).toBe("zh-CN");
    expect(getPreferredLanguage({ browserLanguages: ["zh-HK", "en-GB", "zh-CN"] })).toBe("en");
    expect(getPreferredLanguage({ browserLanguages: ["ja-JP", "zh-Hant-TW", "zh-SG"] })).toBe("zh-CN");
    expect(getPreferredLanguage({ browserLanguages: ["de-DE", "zh-MO", "zh"] })).toBe("zh-CN");
  });

  it("falls back to English when no browser language is supported", () => {
    expect(getPreferredLanguage({ browserLanguages: ["zh-TW", "zh-HK", "zh-Hant"] })).toBe("en");
    expect(getPreferredLanguage({ browserLanguages: ["fr-CA", "de-DE", "ja-JP", "uk-UA"] })).toBe("en");
    expect(getPreferredLanguage({ browserLanguages: ["xx-XX"] })).toBe("en");
    expect(getPreferredLanguage({ browserLanguages: [] })).toBe("en");
    expect(getPreferredLanguage()).toBe("en");
  });
});
