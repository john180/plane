/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { NAMESPACES } from "../constants/namespaces";
import { i18nInstance, initPromise, setLanguage } from "./index";

const LOCALES_DIR = path.resolve(__dirname, "../locales");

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

function extractPlaceholders(template: string): string[] {
  const matches = template.match(/\{[a-zA-Z0-9_]+\}/g) ?? [];
  return [...new Set(matches)].toSorted();
}

describe("Batch J2: ui-punctuation namespace & bilingual punctuation interpolation", () => {
  const enPunctuation = flattenObject(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "en/ui-punctuation.json"), "utf-8")) as Record<string, unknown>
  );
  const zhPunctuation = flattenObject(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "zh-CN/ui-punctuation.json"), "utf-8")) as Record<string, unknown>
  );

  beforeAll(async () => {
    await initPromise;
  });

  afterEach(async () => {
    await setLanguage("en");
  });

  it("registers ui-punctuation in NAMESPACES with strict en and zh-CN key and placeholder parity", () => {
    expect(NAMESPACES).toContain("ui-punctuation");

    const enKeys = Object.keys(enPunctuation).toSorted();
    const zhKeys = Object.keys(zhPunctuation).toSorted();
    expect(zhKeys).toEqual(enKeys);
    expect(enKeys.length).toBeGreaterThan(0);

    for (const key of enKeys) {
      expect(zhPunctuation[key].trim().length, `zh-CN value empty for ${key}`).toBeGreaterThan(0);
      expect(extractPlaceholders(zhPunctuation[key]), `placeholder mismatch for ${key}`).toEqual(
        extractPlaceholders(enPunctuation[key])
      );
    }
  });

  it("interpolates labels and values with commas and braces verbatim across en and zh-CN switches", async () => {
    const specialName = "Core, {v2} API";
    const specialValue = "Alpha, {beta}";

    await setLanguage("en");
    expect(i18nInstance.t("ui_punctuation.inline_list_separator")).toBe(",");
    expect(i18nInstance.t("ui_punctuation.label_value", { label: specialName, value: specialValue })).toBe(
      `${specialName}: ${specialValue}`
    );
    expect(i18nInstance.t("ui_punctuation.label_with_colon", { label: specialName })).toBe(`${specialName}:`);
    expect(i18nInstance.t("ui_punctuation.aria.field_value", { label: specialName, value: specialValue })).toBe(
      `${specialName}, ${specialValue}`
    );
    expect(i18nInstance.t("ui_punctuation.aria.remove_chip", { label: specialName })).toBe(`Remove ${specialName}`);
    expect(i18nInstance.t("ui_punctuation.select.selected_count", { count: 4 })).toBe("4 selected");

    await setLanguage("zh-CN");
    expect(i18nInstance.t("ui_punctuation.inline_list_separator")).toBe("、");
    expect(i18nInstance.t("ui_punctuation.label_value", { label: specialName, value: specialValue })).toBe(
      `${specialName}：${specialValue}`
    );
    expect(i18nInstance.t("ui_punctuation.label_with_colon", { label: specialName })).toBe(`${specialName}：`);
    expect(i18nInstance.t("ui_punctuation.aria.field_value", { label: specialName, value: specialValue })).toBe(
      `${specialName}：${specialValue}`
    );
    expect(i18nInstance.t("ui_punctuation.aria.remove_chip", { label: specialName })).toBe(`移除：${specialName}`);
    expect(i18nInstance.t("ui_punctuation.select.selected_count", { count: 4 })).toBe("已选择 4 项");

    await setLanguage("en");
    expect(i18nInstance.t("ui_punctuation.label_with_colon", { label: specialName })).toBe(`${specialName}:`);
  });
});
