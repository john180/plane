/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FALLBACK_LANGUAGE } from "../constants/language";
import { syncDocumentLanguage } from "../provider";
import { setLanguage } from "./index";

const REPO_ROOT = path.resolve(import.meta.dirname, "../../../..");

describe("html[lang] synchronization and root layout guard", () => {
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;

  let mockDocumentElement: { lang: string };

  beforeEach(() => {
    const store = new Map<string, string>();
    mockDocumentElement = { lang: "en" };

    Object.defineProperty(globalThis, "window", {
      value: {
        localStorage: {
          getItem: (key: string) => store.get(key) ?? null,
          setItem: (key: string, value: string) => {
            store.set(key, value);
          },
          removeItem: (key: string) => {
            store.delete(key);
          },
        },
      },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "document", {
      value: { documentElement: mockDocumentElement },
      configurable: true,
      writable: true,
    });
  });

  afterEach(async () => {
    await setLanguage(FALLBACK_LANGUAGE);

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
  });

  it("restores document.documentElement.lang to zh-CN if overwritten back to en or unsupported locale", async () => {
    await setLanguage("zh-CN");
    expect(mockDocumentElement.lang).toBe("zh-CN");

    mockDocumentElement.lang = "en";
    syncDocumentLanguage();
    expect(mockDocumentElement.lang).toBe("zh-CN");

    mockDocumentElement.lang = "zh-TW";
    syncDocumentLanguage();
    expect(mockDocumentElement.lang).toBe("zh-CN");
  });

  it("syncs document.documentElement.lang to en when active language is en", async () => {
    await setLanguage("en");
    mockDocumentElement.lang = "fr";

    syncDocumentLanguage();
    expect(mockDocumentElement.lang).toBe("en");
  });

  it.each(["apps/web/app/root.tsx", "apps/admin/app/root.tsx", "apps/space/app/root.tsx"])(
    '%s does not hardcode <html lang="en">',
    (relativePath) => {
      const source = fs.readFileSync(path.join(REPO_ROOT, relativePath), "utf8");
      expect(source).not.toMatch(/<html\b[^>]*\blang=["']en["']/);
      expect(source).toContain("suppressHydrationWarning");
    }
  );
});
