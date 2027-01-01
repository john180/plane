/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import fs from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { NAMESPACES } from "../constants/namespaces";
import { i18nInstance, setLanguage } from "./index";
import { getSpaceMeta } from "./space-meta";

const LOCALES_DIR = path.resolve(__dirname, "../locales");
const REPO_ROOT = path.resolve(__dirname, "../../../..");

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

function extractPlaceholders(value: string): string[] {
  return [...value.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((match) => match[1]).toSorted();
}

describe("apps/space i18n localization regression", () => {
  const enSpace = flattenObject(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "en/space.json"), "utf-8")) as Record<string, unknown>
  );
  const zhSpace = flattenObject(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, "zh-CN/space.json"), "utf-8")) as Record<string, unknown>
  );

  afterAll(async () => {
    await setLanguage("en");
  });

  it("registers the space namespace with 100% key and placeholder parity between en and zh-CN", () => {
    expect(NAMESPACES).toContain("space");

    const enKeys = Object.keys(enSpace).toSorted();
    const zhKeys = Object.keys(zhSpace).toSorted();
    expect(enKeys.length).toBeGreaterThan(0);
    expect(zhKeys).toEqual(enKeys);

    for (const key of enKeys) {
      expect(enSpace[key], `en/space.json has empty value for ${key}`).toBeTruthy();
      expect(zhSpace[key], `zh-CN/space.json has empty value for ${key}`).toBeTruthy();
      expect(zhSpace[key], `zh-CN/space.json still has English fallback for ${key}`).not.toBe(enSpace[key]);
      expect(extractPlaceholders(zhSpace[key]), `placeholder mismatch for ${key}`).toEqual(
        extractPlaceholders(enSpace[key])
      );
    }
  });

  it("switches space and reused auth/common translations cleanly between en and zh-CN", async () => {
    await setLanguage("en");
    expect(i18nInstance.t("space.error_page.refresh" as never)).toBe("Refresh");
    expect(i18nInstance.t("space.common.sign_in" as never)).toBe("Sign in");
    expect(i18nInstance.t("space.filters.view_all" as never)).toBe("View all");
    expect(i18nInstance.t("space.comments.placeholder" as never)).toBe("Add comment...");
    expect(i18nInstance.t("space.auth.oauth.provider_logo_alt" as never, { provider: "Google" })).toContain("logo");
    expect(i18nInstance.t("space.auth.unique_code.resend_in_short" as never, { seconds: 30 })).toContain("Resend in");

    await setLanguage("zh-CN");
    expect(i18nInstance.t("space.error_page.refresh" as never)).toBe("刷新");
    expect(i18nInstance.t("space.common.sign_in" as never)).toBe("登录");
    expect(i18nInstance.t("space.filters.view_all" as never)).toBe("查看全部");
    expect(i18nInstance.t("space.comments.placeholder" as never)).toBe("添加评论...");
    expect(i18nInstance.t("space.auth.oauth.provider_logo_alt" as never, { provider: "Google" })).toContain("图标");
    expect(i18nInstance.t("space.auth.unique_code.resend_in_short" as never, { seconds: 30 })).toContain("重发");
    expect(i18nInstance.t("space.comments.bot_display_name" as never, { name: "Plane" })).toContain("机器人");

    const reusedKeys = [
      "auth.common.email.label",
      "auth.common.email.errors.invalid",
      "auth.errors.5000.title",
      "auth.errors.default.message",
      "common.filters",
      "common.states",
      "common.priority",
      "sign_out",
      "default_global_view.all_issues",
      "issue.label",
      "copy_link",
    ];
    for (const key of reusedKeys) {
      const rendered = i18nInstance.t(key as never);
      expect(rendered, `t("${key}") fell back to raw key in zh-CN`).not.toBe(key);
      expect(rendered, `t("${key}") rendered empty in zh-CN`).toBeTruthy();
    }
  });

  it("localizes default SSR/client metadata for en and zh-CN via getSpaceMeta and syncs all meta tags", () => {
    const enMeta = getSpaceMeta("en");
    const zhMeta = getSpaceMeta("zh-CN");
    const fallbackMeta = getSpaceMeta("fr" as never);

    expect(enMeta.title).toContain("Plane Publish");
    expect(zhMeta.title).toContain("Plane Publish");
    expect(zhMeta.title).not.toBe(enMeta.title);
    expect(zhMeta.description).not.toBe(enMeta.description);
    expect(zhMeta.board_description).not.toBe(enMeta.board_description);
    expect(fallbackMeta).toEqual(enMeta);

    const rootSource = fs.readFileSync(path.join(REPO_ROOT, "apps/space/app/root.tsx"), "utf-8");
    const layoutSource = fs.readFileSync(path.join(REPO_ROOT, "apps/space/app/issues/[anchor]/layout.tsx"), "utf-8");
    const metaHelperSource = fs.readFileSync(path.join(REPO_ROOT, "apps/space/helpers/meta.helper.ts"), "utf-8");

    expect(rootSource).not.toContain("i18n-ignore");
    expect(rootSource).toContain('property: "og:title"');
    expect(rootSource).toContain('property: "og:description"');
    expect(rootSource).toContain('name: "twitter:title"');
    expect(rootSource).toContain('name: "twitter:description"');
    expect(layoutSource).toContain("metadata?.name || DEFAULT_TITLE");
    expect(layoutSource).toContain("metadata?.description || defaultDescription");
    expect(layoutSource).toContain("if (!hasCustomDescription)");
    expect(metaHelperSource).toContain('meta[property="og:title"]');
    expect(metaHelperSource).toContain('meta[name="twitter:title"]');
    expect(metaHelperSource).toContain('meta[name="description"]');
    expect(metaHelperSource).toContain('meta[property="og:description"]');
    expect(metaHelperSource).toContain('meta[name="twitter:description"]');
  });

  it("formats comment timestamp tooltip naturally without English 'at' in zh-CN", async () => {
    expect(enSpace["space.comments.timestamp_tooltip"]).toBe("{date} at {time}");
    expect(zhSpace["space.comments.timestamp_tooltip"]).toBe("{date} {time}");
    expect(zhSpace["space.comments.timestamp_tooltip"]).not.toContain(" at ");

    await setLanguage("en");
    const enTooltip = i18nInstance.t("space.comments.timestamp_tooltip" as never, {
      date: "Jan 1, 2027",
      time: "12:30 PM",
    });
    expect(enTooltip).toContain(" at ");

    await setLanguage("zh-CN");
    const zhTooltip = i18nInstance.t("space.comments.timestamp_tooltip" as never, {
      date: "2027-01-01",
      time: "12:30",
    });
    expect(zhTooltip).not.toContain(" at ");
    expect(zhTooltip).not.toBe("space.comments.timestamp_tooltip");
  });

  it("maps every TOOLBAR_ITEMS.lite renderKey to localized labels without mutating command IDs", async () => {
    const toolbarSource = fs.readFileSync(path.join(REPO_ROOT, "apps/space/components/editor/toolbar.tsx"), "utf-8");
    const expectedRenderKeys = [
      "bold",
      "italic",
      "underline",
      "strikethrough",
      "text-align-left",
      "text-align-center",
      "text-align-right",
      "bulleted-list",
      "numbered-list",
      "to-do-list",
      "quote",
      "code",
      "image",
    ];

    for (const renderKey of expectedRenderKeys) {
      expect(toolbarSource, `missing toolbar mapping for ${renderKey}`).toContain(renderKey);
    }

    const toolbarKeys = [
      "space.editor.toolbar.bold",
      "space.editor.toolbar.italic",
      "space.editor.toolbar.underline",
      "space.editor.toolbar.strikethrough",
      "editor.alignment.left",
      "editor.alignment.center",
      "editor.alignment.right",
      "space.editor.toolbar.bulleted_list",
      "space.editor.toolbar.numbered_list",
      "space.editor.toolbar.to_do_list",
      "space.editor.toolbar.quote",
      "space.editor.toolbar.code",
      "space.editor.toolbar.image",
    ];

    await setLanguage("en");
    const enValues = new Map(toolbarKeys.map((key) => [key, i18nInstance.t(key as never)]));

    await setLanguage("zh-CN");
    for (const key of toolbarKeys) {
      const zhValue = i18nInstance.t(key as never);
      expect(zhValue, `t("${key}") fell back to raw key in zh-CN`).not.toBe(key);
      expect(zhValue, `t("${key}") stayed English in zh-CN`).not.toBe(enValues.get(key));
    }
  });

  it("localizes grouping headers, auth continue/OAuth labels, and all space auth error codes in zh-CN", async () => {
    await setLanguage("zh-CN");

    const groupingAndAuthKeys = [
      "default_global_view.all_issues",
      "common.none",
      "common.continue",
      "issue.priority.urgent",
      "issue.priority.high",
      "issue.priority.medium",
      "issue.priority.low",
      "space.auth.header.sign_in.title",
      "space.auth.header.sign_up.title",
      "space.auth.header.default.title",
    ];
    for (const key of groupingAndAuthKeys) {
      const rendered = i18nInstance.t(key as never);
      expect(rendered, `t("${key}") fell back to raw key in zh-CN`).not.toBe(key);
      expect(rendered).toBeTruthy();
    }

    expect(i18nInstance.t("auth.oauth.sign_in_with_provider" as never, { provider: "Google" })).not.toContain(
      "Continue"
    );
    expect(i18nInstance.t("auth.oauth.sign_up_with_provider" as never, { provider: "GitHub" })).not.toContain(
      "Continue"
    );

    const authHelperSource = fs.readFileSync(
      path.join(REPO_ROOT, "apps/space/helpers/authentication.helper.tsx"),
      "utf-8"
    );
    const errorCodes = [...authHelperSource.matchAll(/= "(\d+)"/g)]
      .map((match) => match[1])
      .filter((code) => code !== "5066" && code !== "5138");

    for (const code of errorCodes) {
      const titleKey = code === "5900" ? "auth.common.errors.too_many_attempts" : `auth.errors.${code}.title`;
      expect(i18nInstance.t(titleKey as never), `missing zh-CN title for auth error ${code}`).not.toBe(titleKey);
    }
  });

  it("requires translator in issue-layouts/utils.tsx without hardcoded display fallbacks while keeping group IDs", () => {
    const utilsSource = fs.readFileSync(
      path.join(REPO_ROOT, "apps/space/components/issues/issue-layouts/utils.tsx"),
      "utf-8"
    );

    expect(utilsSource).not.toContain("t?: TTranslate");
    expect(utilsSource).not.toContain("All work items");
    expect(utilsSource).not.toContain('t("common.none") : "None"');
    expect(utilsSource).not.toContain("t(priority.titleTranslationKey) : priority.key");
    expect(utilsSource).toContain("id: `All Issues`");
    expect(utilsSource).toContain('id: "None"');
    expect(utilsSource).toContain('t("default_global_view.all_issues")');
    expect(utilsSource).toContain('t("common.none")');
    expect(utilsSource).toContain("t(priority.titleTranslationKey)");
  });

  it("provides safe bilingual default fallback for unknown/missing auth error codes including 5006", async () => {
    await setLanguage("en");
    const enDefaultTitle = i18nInstance.t("auth.errors.default.title" as never);
    const enDefaultMessage = i18nInstance.t("auth.errors.default.message" as never);
    expect(enDefaultTitle).not.toBe("auth.errors.default.title");
    expect(enDefaultMessage).not.toBe("auth.errors.default.message");

    await setLanguage("zh-CN");
    const zhDefaultTitle = i18nInstance.t("auth.errors.default.title" as never);
    const zhDefaultMessage = i18nInstance.t("auth.errors.default.message" as never);
    expect(zhDefaultTitle).not.toBe("auth.errors.default.title");
    expect(zhDefaultMessage).not.toBe("auth.errors.default.message");
    expect(zhDefaultTitle).not.toBe(enDefaultTitle);
    expect(zhDefaultMessage).not.toBe(enDefaultMessage);

    const authHelperSource = fs.readFileSync(
      path.join(REPO_ROOT, "apps/space/helpers/authentication.helper.tsx"),
      "utf-8"
    );
    const authRootSource = fs.readFileSync(
      path.join(REPO_ROOT, "apps/space/components/account/auth-forms/auth-root.tsx"),
      "utf-8"
    );
    const toolbarSource = fs.readFileSync(path.join(REPO_ROOT, "apps/space/components/editor/toolbar.tsx"), "utf-8");

    // Auth helper: always returns BANNER_ALERT with default bilingual fallback and requires t
    expect(authHelperSource).not.toContain("return undefined;");
    expect(authHelperSource).not.toContain("t ? t(key, params) : key");
    expect(authHelperSource).toContain('title: t("auth.errors.default.title")');
    expect(authHelperSource).toContain('message: t("auth.errors.default.message")');
    expect(authHelperSource).toContain("LINKED_ERROR_CONFIG");

    // Auth root: null-safe error_code access and always sets errorContext even for unknown/missing codes
    expect(authRootSource).not.toMatch(/error\.error_code\.toString\(\)/);
    expect(authRootSource).toContain("error?.error_code?.toString()");
    expect(authRootSource).toContain('setErrorContext({ code: "5006" })');

    // Toolbar: uses getToolbarItemLabel for Tooltip label and aria-label instead of raw item.name
    expect(toolbarSource).not.toContain("label={item.name}");
    expect(toolbarSource).not.toContain("aria-label={item.name}");
    expect(toolbarSource).toContain("const itemLabel = getToolbarItemLabel(item, t);");
    expect(toolbarSource).toContain("label={itemLabel}");
    expect(toolbarSource).toContain("aria-label={itemLabel}");
  });
});
