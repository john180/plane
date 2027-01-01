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

  it.each(["fr", "zh-TW", "ua", "de", "", "invalid", 123, {}, []])(
    "never activates or persists unsupported or non-string language %j when storage is invalid",
    async (invalid) => {
      await setLanguage("en");
      mockStorage.setItem(LANGUAGE_STORAGE_KEY, "fr");

      await setLanguage(invalid as TLanguage);
      expect(i18nInstance.language).toBe(FALLBACK_LANGUAGE);
      expect(mockDocumentElement.lang).toBe(FALLBACK_LANGUAGE);
      expect(mockStorage.getItem(LANGUAGE_STORAGE_KEY)).toBeNull();
    }
  );

  it.each(["fr", "zh-TW", "", "invalid", 123, {}, []])(
    "preserves valid stored zh-CN preference and keeps i18n, HTML lang, and storage in sync on invalid input %j",
    async (invalid) => {
      await setLanguage("en");
      mockStorage.setItem(LANGUAGE_STORAGE_KEY, "zh-CN");

      await setLanguage(invalid as TLanguage);
      expect(i18nInstance.language).toBe("zh-CN");
      expect(mockDocumentElement.lang).toBe("zh-CN");
      expect(mockStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("zh-CN");
    }
  );

  it("works cleanly when localStorage is disabled or throws", async () => {
    await setLanguage("zh-CN");

    Object.defineProperty(globalThis, "window", {
      value: {
        localStorage: {
          getItem: () => {
            throw new Error("Storage disabled");
          },
          setItem: () => {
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

    await setLanguage("fr" as TLanguage);
    expect(i18nInstance.language).toBe("zh-CN");
    expect(mockDocumentElement.lang).toBe("zh-CN");

    await setLanguage("en");
    expect(i18nInstance.language).toBe("en");
    expect(mockDocumentElement.lang).toBe("en");

    await resetLanguagePreference();
    expect(i18nInstance.language).toBe("en");
    expect(mockDocumentElement.lang).toBe("en");
  });

  it("works cleanly in non-browser environments without window or document", async () => {
    await setLanguage("zh-CN");

    Object.defineProperty(globalThis, "window", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "document", {
      value: undefined,
      configurable: true,
      writable: true,
    });

    await setLanguage({} as unknown as TLanguage);
    expect(i18nInstance.language).toBe("zh-CN");

    await setLanguage("en");
    expect(i18nInstance.language).toBe("en");

    await resetLanguagePreference();
    expect(i18nInstance.language).toBe("en");
  });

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
