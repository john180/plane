/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { i18nInstance, setLanguage } from "./index";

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

function loadLocaleFlat(locale: string): Record<string, string> {
  const dir = path.join(LOCALES_DIR, locale);
  const flat: Record<string, string> = {};
  for (const file of fs.readdirSync(dir).toSorted()) {
    if (!file.endsWith(".json")) continue;
    const raw = JSON.parse(fs.readFileSync(path.join(dir, file), "utf-8")) as Record<string, unknown>;
    Object.assign(flat, flattenObject(raw));
  }
  return flat;
}

describe("i18n missing keys & locale parity regression", () => {
  const enFlat = loadLocaleFlat("en");
  const zhFlat = loadLocaleFlat("zh-CN");
  const allLocales = fs
    .readdirSync(LOCALES_DIR)
    .filter((entry) => fs.statSync(path.join(LOCALES_DIR, entry)).isDirectory())
    .toSorted();

  it("includes all 9 previously missing or remapped keys in en and zh-CN", async () => {
    const requiredKeys = [
      "common.activity",
      "common.warning",
      "auth.reset_password.title",
      "auth.reset_password.description",
      "auth.sign_in.header.label",
      "auth.sign_up.header.label",
      "copied_to_clipboard_description",
      "entity.all",
      "issue.add.cycle.success",
    ];

    for (const key of requiredKeys) {
      expect(enFlat[key], `en missing ${key}`).toBeTruthy();
      expect(zhFlat[key], `zh-CN missing ${key}`).toBeTruthy();
    }

    await setLanguage("zh-CN");
    for (const key of requiredKeys) {
      const rendered = i18nInstance.t(key as never);
      expect(rendered, `t("${key}") fell back to raw key`).not.toBe(key);
      expect(rendered, `t("${key}") rendered empty`).toBeTruthy();
    }
    expect(enFlat["entity.all"]).toContain("{entity}");
    expect(zhFlat["entity.all"]).toContain("{entity}");
    expect(enFlat["issue.add.cycle.success"]).toContain("{count, plural,");
    expect(zhFlat["issue.add.cycle.success"]).toContain("{count, plural,");
  });

  it("keeps all 23 locales in 100% key parity with en", () => {
    const enKeys = Object.keys(enFlat).toSorted();
    for (const locale of allLocales) {
      const localeKeys = Object.keys(loadLocaleFlat(locale)).toSorted();
      expect(localeKeys, `key mismatch in locale ${locale}`).toEqual(enKeys);
    }
  });

  it("uses localized translations instead of English fallbacks in bg, ka-ge, nl, sv", () => {
    const sampleKeys = [
      "auth.errors.5000.message",
      "auth.errors.default.message",
      "cycle_delete_modal.title",
      "module_delete_modal.title",
      "page_create_modal.title",
      "workspace_invitation.invited_title",
    ];

    for (const locale of ["bg", "ka-ge", "nl", "sv"]) {
      const locFlat = loadLocaleFlat(locale);
      for (const key of sampleKeys) {
        expect(locFlat[key], `${locale} missing ${key}`).toBeTruthy();
        expect(locFlat[key], `${locale} still has English fallback for ${key}`).not.toBe(enFlat[key]);
      }
    }
  });

  it("preserves dynamic auth.errors.* keys and default fallback entries", async () => {
    const dynamicErrorKeys = [
      "auth.errors.5000.title",
      "auth.errors.5000.message",
      "auth.errors.5017.title",
      "auth.errors.5017.message",
      "auth.errors.5019.message",
      "auth.errors.5066.title",
      "auth.common.password.errors.too_many_wrong",
      "auth.errors.5900.message",
      "auth.errors.contact.administrator",
      "auth.errors.default.title",
      "auth.errors.default.message",
    ];

    for (const key of dynamicErrorKeys) {
      expect(enFlat[key], `en missing ${key}`).toBeTruthy();
      expect(zhFlat[key], `zh-CN missing ${key}`).toBeTruthy();
    }

    // 5066 uses auth.common.password.errors.too_many_wrong for its body message
    expect(enFlat["auth.errors.5066.message"]).toBeUndefined();
    expect(zhFlat["auth.errors.5066.message"]).toBeUndefined();

    await setLanguage("zh-CN");
    for (const key of [
      "auth.errors.5017.title",
      "auth.errors.5017.message",
      "auth.errors.5066.title",
      "auth.common.password.errors.too_many_wrong",
    ]) {
      const rendered = i18nInstance.t(key as never);
      expect(rendered, `t("${key}") fell back to raw key`).not.toBe(key);
      expect(rendered, `t("${key}") rendered empty`).toBeTruthy();
    }
  });

  it("exposes string leaf keys for calendar and gantt layout labels alongside nested subkeys", async () => {
    const layoutLabelKeys = [
      "issue.layouts.list",
      "issue.layouts.kanban",
      "issue.layouts.calendar.label",
      "issue.layouts.spreadsheet",
      "issue.layouts.gantt.label",
      "issue.layouts.calendar.action_failed",
      "issue.layouts.calendar.due_before_start",
      "issue.layouts.gantt.update_dates_error",
    ];

    for (const key of layoutLabelKeys) {
      expect(typeof enFlat[key], `en ${key} should be string`).toBe("string");
      expect(typeof zhFlat[key], `zh-CN ${key} should be string`).toBe("string");
    }

    await setLanguage("zh-CN");
    expect(i18nInstance.t("issue.layouts.calendar.label" as never)).toBe("日历");
    expect(i18nInstance.t("issue.layouts.gantt.label" as never)).toBe("时间线");
  });
});
