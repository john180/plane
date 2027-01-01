/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { afterEach, describe, expect, it } from "vitest";
import { LANGUAGE_STORAGE_KEY, SUPPORTED_LANGUAGES } from "../constants/language";
import {
  getInitialLanguage,
  getMatchingSupportedLanguage,
  getPreferredLanguage,
  isSupportedLanguage,
} from "./language-detector";

describe("isSupportedLanguage", () => {
  it("accepts only en and zh-CN", () => {
    expect(SUPPORTED_LANGUAGES.map((l) => l.value)).toEqual(["en", "zh-CN"]);
    expect(isSupportedLanguage("en")).toBe(true);
    expect(isSupportedLanguage("zh-CN")).toBe(true);

    for (const unsupported of [
      "fr",
      "de",
      "ja",
      "ua",
      "uk",
      "zh-TW",
      "zh-HK",
      "zh-cn",
      "en-US",
      "",
      null,
      undefined,
      0,
      123,
      true,
      false,
      {},
      { language: "zh-CN" },
      ["zh-CN"],
      Symbol("en"),
    ]) {
      expect(isSupportedLanguage(unsupported), `expected ${String(unsupported)} to be unsupported`).toBe(false);
    }
  });
});

describe("getMatchingSupportedLanguage", () => {
  it("matches valid Simplified Chinese variants to zh-CN", () => {
    for (const tag of [
      "zh",
      "zh-CN",
      "zh_CN",
      "zh-cn",
      "zh-Hans",
      "zh-Hans-CN",
      "zh-SG",
      "zh_SG",
      "zh-Hans-SG",
      "zh-Hans-x-tw",
      "zh-CN-x-tw",
      "zh-SG-x-hant",
      "zh-Hans-u-ca-tw",
      "zh-CN-u-rg-twzzzz",
    ]) {
      expect(getMatchingSupportedLanguage(tag), `expected ${tag} -> zh-CN`).toBe("zh-CN");
    }
  });

  it("matches valid English variants to en", () => {
    for (const tag of ["en", "EN", "en-US", "en_US", "en-GB", "en-AU", "en-Latn-US", "en-x-zh-cn"]) {
      expect(getMatchingSupportedLanguage(tag), `expected ${tag} -> en`).toBe("en");
    }
  });

  it("skips Traditional Chinese tags, non-Simplified scripts, other languages, malformed tags, and non-string inputs", () => {
    const skippedTags: unknown[] = [
      "zh-TW",
      "zh_TW",
      "zh-HK",
      "zh-MO",
      "zh-Hant",
      "zh-Hant-TW",
      "zh-Hant-HK",
      "zh-Hant-MO",
      "zh-Hant-CN",
      "zh-Latn",
      "zh-Latn-CN",
      "zh-Hans-TW",
      "zh-Hans-HK",
      "zh-TW-x-cn",
      "zh-Hant-x-cn",
      "zh-US-x-cn",
      "zh-Latn-x-cn",
      "zh-TW-u-rg-cnzzzz",
      "zh-XX",
      "fr",
      "fr-CA",
      "fr-x-zh-cn",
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
      "en-x",
      "en--US",
      "zh-",
      "x-en",
      "x-zh-CN",
      "invalid_tag_that_is_too_long",
      null,
      undefined,
      0,
      123,
      true,
      {},
      { tag: "zh-CN" },
      ["zh-CN"],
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

  it("ignores legacy third-language, invalid, or non-string stored preferences and falls back to browser languages", () => {
    expect(getPreferredLanguage({ storedLanguage: "fr", browserLanguages: ["zh-CN"] })).toBe("zh-CN");
    expect(getPreferredLanguage({ storedLanguage: "zh-TW", browserLanguages: ["zh-Hans"] })).toBe("zh-CN");
    expect(getPreferredLanguage({ storedLanguage: "de", browserLanguages: ["ja-JP"] })).toBe("en");
    expect(getPreferredLanguage({ storedLanguage: "xx", browserLanguages: ["en-GB"] })).toBe("en");
    expect(getPreferredLanguage({ storedLanguage: { lang: "zh-CN" }, browserLanguages: [123, {}, "zh-CN"] })).toBe(
      "zh-CN"
    );
    expect(getPreferredLanguage({ storedLanguage: 42, browserLanguages: [null, undefined, "en-US"] })).toBe("en");
  });

  it("selects the first supported language in browser preference order", () => {
    expect(getPreferredLanguage({ browserLanguages: ["en-x", "zh-CN"] })).toBe("zh-CN");
    expect(getPreferredLanguage({ browserLanguages: ["zh-Latn-CN", "en"] })).toBe("en");
    expect(getPreferredLanguage({ browserLanguages: ["zh-Hans-x-tw", "en"] })).toBe("zh-CN");
    expect(getPreferredLanguage({ browserLanguages: ["zh-TW-x-cn", "en"] })).toBe("en");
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

describe("getInitialLanguage", () => {
  const originalWindow = globalThis.window;
  const originalNavigator = globalThis.navigator;

  afterEach(() => {
    Object.defineProperty(globalThis, "window", {
      value: originalWindow,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "navigator", {
      value: originalNavigator,
      configurable: true,
      writable: true,
    });
  });

  it("clears stale unsupported userLanguage on startup and falls back to browser detection", () => {
    const store = new Map<string, string>([[LANGUAGE_STORAGE_KEY, "fr"]]);
    Object.defineProperty(globalThis, "window", {
      value: {
        localStorage: {
          getItem: (key: string) => store.get(key) ?? null,
          removeItem: (key: string) => store.delete(key),
        },
      },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "navigator", {
      value: { languages: ["zh-Hans-x-tw", "en-US"], language: "zh-Hans-x-tw" },
      configurable: true,
      writable: true,
    });

    expect(getInitialLanguage()).toBe("zh-CN");
    expect(store.has(LANGUAGE_STORAGE_KEY)).toBe(false);
  });

  it("preserves valid userLanguage on startup", () => {
    const store = new Map<string, string>([[LANGUAGE_STORAGE_KEY, "zh-CN"]]);
    Object.defineProperty(globalThis, "window", {
      value: {
        localStorage: {
          getItem: (key: string) => store.get(key) ?? null,
          removeItem: (key: string) => store.delete(key),
        },
      },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "navigator", {
      value: { languages: ["en-US"], language: "en-US" },
      configurable: true,
      writable: true,
    });

    expect(getInitialLanguage()).toBe("zh-CN");
    expect(store.get(LANGUAGE_STORAGE_KEY)).toBe("zh-CN");
  });

  it("works when localStorage is disabled or throws on read/remove", () => {
    Object.defineProperty(globalThis, "window", {
      value: {
        localStorage: {
          getItem: () => {
            throw new Error("Storage disabled");
          },
          removeItem: () => {
            throw new Error("Storage disabled");
          },
        },
      },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "navigator", {
      value: { languages: ["zh-CN"], language: "zh-CN" },
      configurable: true,
      writable: true,
    });

    expect(getInitialLanguage()).toBe("zh-CN");

    Object.defineProperty(globalThis, "window", {
      value: {
        localStorage: {
          getItem: () => "zh-TW",
          removeItem: () => {
            throw new Error("Read-only storage");
          },
        },
      },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "navigator", {
      value: { languages: ["en-GB"], language: "en-GB" },
      configurable: true,
      writable: true,
    });

    expect(getInitialLanguage()).toBe("en");
  });

  it("falls back to English in non-browser environments", () => {
    Object.defineProperty(globalThis, "window", {
      value: undefined,
      configurable: true,
      writable: true,
    });

    expect(getInitialLanguage()).toBe("en");
  });
});
