/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FALLBACK_LANGUAGE, LANGUAGE_BY_TAG, LANGUAGE_STORAGE_KEY, SUPPORTED_LANGUAGES } from "../constants/language";
import type { TLanguage } from "../types";
import { i18nInstance, resetLanguagePreference, setLanguage } from "./index";

function createMockStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe("setLanguage and resetLanguagePreference", () => {
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;
  const originalNavigator = globalThis.navigator;

  let mockStorage: ReturnType<typeof createMockStorage>;
  let mockDocumentElement: { lang: string };

  beforeEach(() => {
    mockStorage = createMockStorage();
    mockDocumentElement = { lang: "" };

    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "document", {
      value: { documentElement: mockDocumentElement },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "navigator", {
      value: { languages: ["en-US"], language: "en-US" },
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, "window", {
      value: originalWindow,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "document", {
      value: originalDocument,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "navigator", {
      value: originalNavigator,
      configurable: true,
      writable: true,
    });
  });

  it("exposes strictly en and zh-CN in runtime registries", () => {
    expect(SUPPORTED_LANGUAGES).toEqual([
      { label: "English", value: "en" },
      { label: "简体中文", value: "zh-CN" },
    ]);
    expect([...LANGUAGE_BY_TAG.entries()]).toEqual([
      ["en", "en"],
      ["zh-CN", "zh-CN"],
    ]);
  });

  it("switches between en and zh-CN, updating localStorage and document.documentElement.lang", async () => {
    await setLanguage("zh-CN");
    expect(i18nInstance.language).toBe("zh-CN");
    expect(mockStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("zh-CN");
    expect(mockDocumentElement.lang).toBe("zh-CN");

    await setLanguage("en");
    expect(i18nInstance.language).toBe("en");
    expect(mockStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("en");
    expect(mockDocumentElement.lang).toBe("en");
  });

  it.each(["fr", "zh-TW", "ua", "de", "", "invalid"])(
    "never activates or persists unsupported language %j",
    async (invalid) => {
      mockStorage.setItem(LANGUAGE_STORAGE_KEY, "fr");

      await setLanguage(invalid as TLanguage);
      expect(i18nInstance.language).toBe(FALLBACK_LANGUAGE);
      expect(mockDocumentElement.lang).toBe(FALLBACK_LANGUAGE);
      expect(mockStorage.getItem(LANGUAGE_STORAGE_KEY)).toBeNull();
    }
  );

  it("resets language preference using strict bilingual browser detection", async () => {
    mockStorage.setItem(LANGUAGE_STORAGE_KEY, "zh-CN");
    Object.defineProperty(globalThis, "navigator", {
      value: { languages: ["zh-TW", "zh-SG", "en-US"], language: "zh-TW" },
      configurable: true,
      writable: true,
    });

    await resetLanguagePreference();
    expect(mockStorage.getItem(LANGUAGE_STORAGE_KEY)).toBeNull();
    expect(i18nInstance.language).toBe("zh-CN");
    expect(mockDocumentElement.lang).toBe("zh-CN");

    Object.defineProperty(globalThis, "navigator", {
      value: { languages: ["zh-TW", "fr-FR"], language: "zh-TW" },
      configurable: true,
      writable: true,
    });

    await resetLanguagePreference();
    expect(i18nInstance.language).toBe("en");
    expect(mockDocumentElement.lang).toBe("en");
  });
});
