/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { NAMESPACES } from "../constants/namespaces";
import { i18nInstance, initPromise, setLanguage } from "../index";

const LOCALES_DIR = path.resolve(import.meta.dirname, "../locales");

const flattenKeys = (obj: Record<string, unknown>, prefix = ""): Record<string, string> => {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") {
      result[fullKey] = value;
    } else if (value && typeof value === "object") {
      Object.assign(result, flattenKeys(value as Record<string, unknown>, fullKey));
    }
  }
  return result;
};

const extractPlaceholders = (text: string): string[] =>
  [...text.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((match) => match[1]).toSorted();

describe("Batch N workspace-notifications namespace", () => {
  const enJson = JSON.parse(
    fs.readFileSync(path.join(LOCALES_DIR, "en/workspace-notifications.json"), "utf-8")
  ) as Record<string, unknown>;
  const zhJson = JSON.parse(
    fs.readFileSync(path.join(LOCALES_DIR, "zh-CN/workspace-notifications.json"), "utf-8")
  ) as Record<string, unknown>;

  const enFlat = flattenKeys(enJson);
  const zhFlat = flattenKeys(zhJson);

  it("registers workspace-notifications in NAMESPACES with strict en/zh-CN key and placeholder parity", () => {
    expect(NAMESPACES).toContain("workspace-notifications");
    expect(Object.keys(zhFlat).toSorted()).toEqual(Object.keys(enFlat).toSorted());

    for (const [key, enVal] of Object.entries(enFlat)) {
      const zhVal = zhFlat[key];
      expect(zhVal, `zh-CN value missing or empty for ${key}`).toBeTruthy();
      expect(extractPlaceholders(zhVal), `placeholder mismatch for ${key}`).toEqual(extractPlaceholders(enVal));
    }
  });

  it("renders all workspace-notifications keys cleanly via i18next in both en and zh-CN", async () => {
    await initPromise;

    const assertLocale = async (locale: "en" | "zh-CN") => {
      await setLanguage(locale);
      for (const key of Object.keys(enFlat)) {
        const rendered = i18nInstance.t(key, {
          actor: "Lin",
          value: "PROJ-42",
          field: locale === "zh-CN" ? "字段" : "field",
        });
        expect(rendered, `${locale}:${key} fell back to raw key`).not.toBe(key);
        expect(rendered, `${locale}:${key} leaked raw placeholder`).not.toMatch(/\{(actor|value|field)\}/);
      }
    };

    await assertLocale("en");
    await assertLocale("zh-CN");
    await setLanguage("en");
  });
});
