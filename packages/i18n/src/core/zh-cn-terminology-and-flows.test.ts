/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { NAMESPACES } from "../constants/namespaces";
import { i18nInstance, initPromise, setLanguage } from "./index";

const LOCALES_DIR = path.resolve(__dirname, "../locales");

function loadNamespace(locale: "en" | "zh-CN", ns: string): Record<string, unknown> {
  const filePath = path.join(LOCALES_DIR, locale, `${ns}.json`);
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as Record<string, unknown>;
}

function flattenEntries(obj: Record<string, unknown>, prefix = ""): Array<[string, string]> {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") {
      entries.push([fullKey, value]);
    } else if (value && typeof value === "object" && !Array.isArray(value)) {
      entries.push(...flattenEntries(value as Record<string, unknown>, fullKey));
    }
  }
  return entries;
}

function loadAllLocaleResources(locale: "en" | "zh-CN"): Record<string, Record<string, unknown>> {
  const res: Record<string, Record<string, unknown>> = {};
  for (const ns of NAMESPACES) {
    res[ns] = loadNamespace(locale, ns);
  }
  return res;
}

function isIconPickerAliasKey(ns: string, key: string): boolean {
  return ns === "icon-picker" && key.startsWith("icon_picker.aliases.");
}

function stripIcuBraces(value: string): string {
  // Remove ICU expression headers like `{count, plural, one {...} other {...}}` braces/commas
  // so we only check natural-language Chinese punctuation.
  return value.replace(/\{[a-zA-Z0-9_]+,\s*(?:plural|select|selectordinal),/g, "{");
}

function parseTsxFile(filePath: string): ts.SourceFile {
  const sourceText = fs.readFileSync(filePath, "utf-8");
  return ts.createSourceFile(filePath, sourceText, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
}

function extractValueI18nPairs(sourceFile: ts.SourceFile, arrayName: string): Array<[string, string]> {
  const pairs: Array<[string, string]> = [];
  const visit = (node: ts.Node): void => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === arrayName &&
      node.initializer &&
      ts.isArrayLiteralExpression(node.initializer)
    ) {
      for (const element of node.initializer.elements) {
        if (!ts.isObjectLiteralExpression(element)) continue;
        let valueStr: string | undefined;
        let i18nKeyStr: string | undefined;
        for (const prop of element.properties) {
          if (!ts.isPropertyAssignment(prop) || !ts.isStringLiteral(prop.initializer)) continue;
          const propName = ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : undefined;
          if (propName === "value") valueStr = prop.initializer.text;
          if (propName === "i18nKey") i18nKeyStr = prop.initializer.text;
        }
        if (valueStr !== undefined && i18nKeyStr !== undefined) {
          pairs.push([valueStr, i18nKeyStr]);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return pairs;
}

function getJsxAttribute(opening: ts.JsxOpeningLikeElement, attrName: string): ts.JsxAttribute | undefined {
  for (const prop of opening.attributes.properties) {
    if (ts.isJsxAttribute(prop) && ts.isIdentifier(prop.name) && prop.name.text === attrName) {
      return prop;
    }
  }
  return undefined;
}

function getJsxStringAttrValue(attr: ts.JsxAttribute | undefined): string | undefined {
  if (!attr?.initializer) return undefined;
  if (ts.isStringLiteral(attr.initializer)) return attr.initializer.text;
  if (
    ts.isJsxExpression(attr.initializer) &&
    attr.initializer.expression &&
    ts.isStringLiteral(attr.initializer.expression)
  ) {
    return attr.initializer.expression.text;
  }
  return undefined;
}

function findMapCallbackJsxElements(sourceFile: ts.SourceFile, arrayName: string): ts.JsxElement[] {
  const elements: ts.JsxElement[] = [];
  const visit = (node: ts.Node): void => {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      ts.isIdentifier(node.expression.expression) &&
      node.expression.expression.text === arrayName &&
      node.expression.name.text === "map" &&
      node.arguments.length > 0
    ) {
      const collectJsx = (child: ts.Node): void => {
        if (ts.isJsxElement(child)) {
          elements.push(child);
        }
        ts.forEachChild(child, collectJsx);
      };
      collectJsx(node.arguments[0]);
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return elements;
}

function findHardcodedMetaTitleLiterals(sourceFile: ts.SourceFile): string[] {
  const hardcodedTitles: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isPropertyAssignment(node)) {
      const propName = ts.isIdentifier(node.name) || ts.isStringLiteral(node.name) ? node.name.text : undefined;
      if (propName === "title") {
        if (ts.isStringLiteral(node.initializer) || ts.isNoSubstitutionTemplateLiteral(node.initializer)) {
          hardcodedTitles.push(node.initializer.text);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return hardcodedTitles;
}

describe("zh-CN full-namespace terminology, punctuation, and register invariants", () => {
  const zhResources = loadAllLocaleResources("zh-CN");
  const enResources = loadAllLocaleResources("en");

  it("keeps all registered namespaces aligned between en and zh-CN with non-empty values", () => {
    expect(NAMESPACES.length).toBeGreaterThan(0);

    const diskEnNamespaces = fs
      .readdirSync(path.join(LOCALES_DIR, "en"))
      .filter((file) => file.endsWith(".json"))
      .map((file) => file.replace(/\.json$/, ""))
      .toSorted();
    const diskZhNamespaces = fs
      .readdirSync(path.join(LOCALES_DIR, "zh-CN"))
      .filter((file) => file.endsWith(".json"))
      .map((file) => file.replace(/\.json$/, ""))
      .toSorted();
    const registeredNamespaces = [...NAMESPACES].toSorted();

    expect(diskEnNamespaces).toEqual(registeredNamespaces);
    expect(diskZhNamespaces).toEqual(registeredNamespaces);

    for (const ns of NAMESPACES) {
      const enKeys = flattenEntries(enResources[ns])
        .map(([k]) => k)
        .toSorted();
      const zhEntries = flattenEntries(zhResources[ns]);
      const zhKeys = zhEntries.map(([k]) => k).toSorted();
      expect(zhKeys, `namespace ${ns} keys should match en`).toEqual(enKeys);
      for (const [key, val] of zhEntries) {
        expect(val.trim().length, `zh-CN ${ns}:${key} must be non-empty`).toBeGreaterThan(0);
      }
    }
  });

  it("enforces core zh-CN glossary terms across all namespaces", () => {
    for (const ns of NAMESPACES) {
      for (const [key, val] of flattenEntries(zhResources[ns])) {
        expect(val, `${ns}:${key} should use 筛选/筛选条件 instead of 过滤器/过滤/筛选器`).not.toMatch(
          /过滤器|过滤|筛选器/
        );
        expect(val, `${ns}:${key} should use 负责人 instead of 受理人/受让人`).not.toMatch(/受理人|受让人/);
        expect(val, `${ns}:${key} should use 可见性 instead of 选择网络`).not.toContain("选择网络");
        expect(val, `${ns}:${key} should use 退出登录 instead of 登出`).not.toContain("登出");
        expect(val, `${ns}:${key} should use 工作区 instead of 工作空间`).not.toContain("工作空间");
        // Only the exact icon_picker.aliases.* subtree stores search-only synonym keywords (e.g. "主页" for the "首页" icon), not visible UI copy.
        if (!isIconPickerAliasKey(ns, key)) {
          expect(val, `${ns}:${key} should use 首页 instead of 主页`).not.toContain("主页");
        }
        expect(val, `${ns}:${key} should use 邮箱验证码/验证码 instead of 唯一码`).not.toContain("唯一码");
        expect(val, `${ns}:${key} should keep half-width spaces around URL/ID next to CJK`).not.toMatch(
          /[\u4e00-\u9fff](?:URL|ID)\b|\b(?:URL|ID)[\u4e00-\u9fff]/
        );
      }
    }

    // Brand marks per .agents/skills/translate/SKILL.md: Intake, Sticky/Stickies, Active Cycles stay Latin;
    // Inbox stays 收件箱, Sticky toolbar stays 固定工具栏.
    expect((zhResources["navigation"]["sidebar"] as Record<string, string>)["intake"]).toBe("Intake");
    expect((zhResources["navigation"]["sidebar"] as Record<string, string>)["inbox"]).toBe("收件箱");
    expect((zhResources["navigation"]["sidebar"] as Record<string, string>)["stickies"]).toBe("Stickies");
    expect((zhResources["navigation"]["sidebar"] as Record<string, string>)["home"]).toBe("首页");
    expect((zhResources["navigation"]["sidebar"] as Record<string, string>)["your_work"]).toBe("我的工作");
    expect(
      (zhResources["power-k"]["power_k"] as Record<string, Record<string, string>>)["navigation_actions"]["nav_home"]
    ).toBe("转到首页");
    // Visible Home icon labels in both icon libraries must stay aligned with 首页
    expect(
      ((zhResources["icon-picker"]["icon_picker"] as Record<string, unknown>)["lucide"] as Record<string, string>)[
        "Home"
      ]
    ).toBe("首页");
    expect(
      ((zhResources["icon-picker"]["icon_picker"] as Record<string, unknown>)["material"] as Record<string, string>)[
        "home"
      ]
    ).toBe("首页");
    expect(zhResources["common"]["active_cycles"]).toBe("Active Cycles");
    expect(zhResources["common"]["intake"]).toBe("Intake");
    expect((zhResources["common"]["common"] as Record<string, string>)["you"]).toBe("您");
    expect(
      (
        ((zhResources["auth"]["auth"] as Record<string, unknown>)["common"] as Record<string, unknown>)[
          "unique_code"
        ] as Record<string, string>
      )["label"]
    ).toBe("验证码");
    expect(
      ((zhResources["page"]["page_editor"] as Record<string, unknown>)["toolbar"] as Record<string, string>)[
        "sticky_toolbar"
      ]
    ).toBe("固定工具栏");
    expect((zhResources["settings"]["profile"] as Record<string, string>)["page_label"]).toBe("我的工作");

    for (const [key, val] of flattenEntries(zhResources["stickies"])) {
      expect(val, `stickies:${key} should keep Sticky/Stickies brand mark instead of 便签/便利贴/贴纸`).not.toMatch(
        /便签|便利贴|贴纸/
      );
    }

    for (const [key, val] of flattenEntries(zhResources["inbox"])) {
      expect(val, `inbox:${key} should keep Intake brand mark instead of 收集箱`).not.toContain("收集箱");
      expect(val, `inbox:${key} should use 延后/延后处理 instead of 暂停`).not.toContain("暂停");
    }

    for (const [key, val] of flattenEntries(zhResources["notification"])) {
      expect(val, `notification:${key} should use 延后处理 instead of 暂停/延后提醒`).not.toMatch(/暂停|延后提醒/);
    }
    expect(
      ((zhResources["notification"]["notification"] as Record<string, unknown>)["options"] as Record<string, string>)[
        "mark_snooze"
      ]
    ).toBe("延后处理");

    // Self-hosted AI description rate_limit must not fabricate a 50 requests/month quota
    const zhRateLimit = (
      ((zhResources["work-item"]["issue"] as Record<string, unknown>)["description"] as Record<string, unknown>)[
        "generate"
      ] as Record<string, string>
    )["rate_limit"];
    const enRateLimit = (
      ((enResources["work-item"]["issue"] as Record<string, unknown>)["description"] as Record<string, unknown>)[
        "generate"
      ] as Record<string, string>
    )["rate_limit"];
    expect(zhRateLimit).toBe("请求过于频繁，请稍后重试。");
    expect(enRateLimit).not.toMatch(/\b50\b|per month/i);
    expect(zhRateLimit).not.toMatch(/50|每月/);

    for (const [key, val] of flattenEntries(zhResources["settings"])) {
      expect(val, `settings:${key} should use 您的 instead of 你的`).not.toContain("你的");
    }

    // Personal/Workspace API Tokens copy must consistently use "API 令牌" (aligned with #33)
    // without mixing "访问令牌" or untranslated "API Token", while keeping password tokens and
    // webhook signing secrets semantically distinct.
    for (const ns of NAMESPACES) {
      for (const [key, val] of flattenEntries(zhResources[ns])) {
        expect(val, `${ns}:${key} should use API 令牌 instead of 访问令牌`).not.toContain("访问令牌");
        expect(val, `${ns}:${key} should use API 令牌 instead of API Token`).not.toContain("API Token");
      }
    }
    const zhWsSettings = (zhResources["workspace-settings"]["workspace_settings"] as Record<string, unknown>)[
      "settings"
    ] as Record<string, unknown>;
    const zhWsApiTokens = zhWsSettings["api_tokens"] as Record<string, unknown>;
    const zhWsApiTokenDelete = zhWsApiTokens["delete"] as Record<string, unknown>;
    expect(zhWsApiTokens["title"]).toBe("API 令牌");
    expect(zhWsApiTokens["add_token"]).toBe("添加 API 令牌");
    expect(zhWsApiTokens["create_token"]).toBe("创建 API 令牌");
    expect(zhWsApiTokens["generate_token"]).toBe("生成 API 令牌");
    expect(zhWsApiTokenDelete["title"]).toBe("删除 API 令牌");
    expect((zhWsApiTokenDelete["success"] as Record<string, string>)["message"]).toBe("API 令牌已成功删除");
    expect((zhWsApiTokenDelete["error"] as Record<string, string>)["message"]).toBe("无法删除 API 令牌");
    expect(
      (
        (zhResources["workspace-settings"]["api_token"] as Record<string, unknown>)["empty_state"] as Record<
          string,
          string
        >
      )["title"]
    ).toBe("暂无 API 令牌");
    expect(
      (
        (zhResources["workspace-settings"]["api_token"] as Record<string, unknown>)["empty_state"] as Record<
          string,
          string
        >
      )["add_token"]
    ).toBe("添加 API 令牌");
    const zhEmptyTokens = (zhResources["empty-state"]["settings_empty_state"] as Record<string, unknown>)[
      "tokens"
    ] as Record<string, string>;
    expect(zhEmptyTokens["title"]).toBe("暂无个人 API 令牌");
    expect(zhEmptyTokens["description"]).toContain("API 令牌");
    expect(zhEmptyTokens["cta_primary"]).toBe("添加 API 令牌");
    const zhAccountApiTokens = (zhResources["settings"]["account_settings"] as Record<string, unknown>)[
      "api_tokens"
    ] as Record<string, string>;
    expect(zhAccountApiTokens["title"]).toBe("个人 API 令牌");
    expect(zhAccountApiTokens["description"]).toContain("API 令牌");
    expect(
      (zhResources["settings"]["profile"] as Record<string, Record<string, string>>)["actions"]["api-tokens"]
    ).toBe("个人 API 令牌");
    expect(
      (
        (zhResources["management"]["management"] as Record<string, Record<string, Record<string, string>>>)[
          "api_tokens"
        ]["empty_state"] as Record<string, string>
      )["description"]
    ).toContain("API 令牌");

    // Auth password tokens and Webhook signing secrets remain distinct concepts
    const zhAuthErrors = (zhResources["auth"]["auth"] as Record<string, unknown>)["errors"] as Record<
      string,
      Record<string, string>
    >;
    expect(zhAuthErrors["5125"]["title"]).toBe("密码令牌无效");
    expect(zhAuthErrors["5130"]["title"]).toBe("密码令牌已过期");
    const zhWebhookSecret = (zhResources["ui-copy"]["ui_copy"] as Record<string, Record<string, unknown>>)[
      "webhook_secret_key"
    ];
    expect(zhWebhookSecret["label"]).toBe("Webhook 密钥");
    expect(zhWebhookSecret["copy_action"]).toBe("复制 Webhook 密钥");
  });

  it("avoids half-width punctuation adjacent to Chinese characters", () => {
    for (const ns of NAMESPACES) {
      for (const [key, val] of flattenEntries(zhResources[ns])) {
        const cleaned = stripIcuBraces(val).replace(/https?:\/\/\S+/g, "");
        // Only the exact icon_picker.aliases.* subtree is split on ASCII "," by packages/blocks/src/emoji-icon-picker/icon/icon-i18n.ts.
        if (!isIconPickerAliasKey(ns, key)) {
          expect(cleaned, `${ns}:${key} has half-width comma next to CJK: ${val}`).not.toMatch(/[\u4e00-\u9fff],/);
        }
        expect(cleaned, `${ns}:${key} has half-width exclamation next to CJK: ${val}`).not.toMatch(/[\u4e00-\u9fff]!/);
        expect(cleaned, `${ns}:${key} has half-width parentheses next to CJK: ${val}`).not.toMatch(
          /[\u4e00-\u9fff]\s*[()]|[()]\s*[\u4e00-\u9fff]/
        );
      }
    }
  });

  it("validates icon_picker.aliases retrieval format and search matching without weakening visible copy rules", async () => {
    const zhIconPicker = zhResources["icon-picker"]["icon_picker"] as Record<string, unknown>;
    const enIconPicker = enResources["icon-picker"]["icon_picker"] as Record<string, unknown>;
    const zhAliases = zhIconPicker["aliases"] as Record<string, Record<string, string>>;
    const enAliases = enIconPicker["aliases"] as Record<string, Record<string, string>>;

    expect(Object.keys(zhAliases["lucide"] ?? {}).length).toBeGreaterThan(0);
    expect(Object.keys(zhAliases["material"] ?? {}).length).toBeGreaterThan(0);

    for (const [localeLabel, aliasRoot] of [
      ["zh-CN", zhAliases],
      ["en", enAliases],
    ] as const) {
      for (const [key, val] of flattenEntries(aliasRoot, "icon_picker.aliases")) {
        expect(val.trim().length, `${localeLabel} ${key} must be non-empty`).toBeGreaterThan(0);
        expect(val, `${localeLabel} ${key} must use ASCII comma delimiter instead of full-width ，`).not.toContain(
          "，"
        );
        const terms = val.split(",").map((term) => term.trim());
        expect(terms.length, `${localeLabel} ${key} must contain at least one search term`).toBeGreaterThan(0);
        for (const term of terms) {
          expect(
            term.length,
            `${localeLabel} ${key} must not contain empty comma-separated term: ${val}`
          ).toBeGreaterThan(0);
        }
        const normalizedTerms = terms.map((term) => term.toLowerCase());
        expect(
          new Set(normalizedTerms).size,
          `${localeLabel} ${key} must not contain duplicate search terms: ${val}`
        ).toBe(normalizedTerms.length);
      }
    }

    // Preserve search synonyms like "主页" and comma-separated keywords like "铃铛, 提醒" while keeping visible Home = 首页
    expect(zhAliases["lucide"]["Home"]).toContain("主页");
    expect(zhAliases["material"]["home"]).toContain("主页");
    expect(zhAliases["lucide"]["Bell"]).toBe("铃铛, 提醒");

    const repoRoot = path.resolve(__dirname, "../../../..");
    const iconI18n = (await import(
      pathToFileURL(path.join(repoRoot, "packages/blocks/src/emoji-icon-picker/icon/icon-i18n.ts")).href
    )) as {
      matchesIconQuery: (rawName: string, localizedLabel: string, query: string, searchAliases?: string) => boolean;
    };

    const zhLucide = zhIconPicker["lucide"] as Record<string, string>;
    const zhMaterial = zhIconPicker["material"] as Record<string, string>;
    expect(iconI18n.matchesIconQuery("Home", zhLucide["Home"], "首页", zhAliases["lucide"]["Home"])).toBe(true);
    expect(iconI18n.matchesIconQuery("Home", zhLucide["Home"], "主页", zhAliases["lucide"]["Home"])).toBe(true);
    expect(iconI18n.matchesIconQuery("home", zhMaterial["home"], "首页", zhAliases["material"]["home"])).toBe(true);
    expect(iconI18n.matchesIconQuery("home", zhMaterial["home"], "主页", zhAliases["material"]["home"])).toBe(true);
    expect(iconI18n.matchesIconQuery("Bell", zhLucide["Bell"], "铃铛", zhAliases["lucide"]["Bell"])).toBe(true);
    expect(iconI18n.matchesIconQuery("Bell", zhLucide["Bell"], "提醒", zhAliases["lucide"]["Bell"])).toBe(true);
  });
});

describe("auth, onboarding, create-workspace, and create-project flows en <-> zh-CN switching", () => {
  const flowKeyChecks: Array<{ key: string; params?: Record<string, unknown>; expectedZhContains: string }> = [
    // Auth & page titles
    { key: "app_metadata.web.title_template", params: { title: "忘记密码" }, expectedZhContains: "忘记密码 - Plane" },
    { key: "auth.forgot_password.page_title", expectedZhContains: "忘记密码" },
    { key: "auth.reset_password.page_title", expectedZhContains: "重置密码" },
    { key: "auth.set_password.page_title", expectedZhContains: "设置密码" },
    { key: "auth.oauth.logo_alt", params: { provider: "GitHub" }, expectedZhContains: "徽标" },
    // Onboarding & invitations
    { key: "onboarding.profile.role_options.individual_contributor", expectedZhContains: "个人贡献者" },
    { key: "onboarding.profile.role_options.senior_leader", expectedZhContains: "高级管理者" },
    { key: "onboarding.profile.role_options.manager", expectedZhContains: "经理" },
    { key: "onboarding.profile.role_options.executive", expectedZhContains: "高管" },
    { key: "onboarding.profile.role_options.freelancer", expectedZhContains: "自由职业者" },
    { key: "onboarding.profile.role_options.student", expectedZhContains: "学生" },
    { key: "onboarding.profile.domain_options.engineering", expectedZhContains: "工程" },
    { key: "onboarding.use_case.options.roadmaps", expectedZhContains: "路线图" },
    { key: "onboarding.switch_account.wrong_email", expectedZhContains: "邮箱" },
    { key: "onboarding.switch_account.title", expectedZhContains: "切换账户" },
    { key: "onboarding.switch_account.description_prefix", expectedZhContains: "通过" },
    { key: "onboarding.switch_account.description_suffix", expectedZhContains: "切换" },
    { key: "onboarding.switch_account.switching", expectedZhContains: "正在切换" },
    { key: "auth.sign_out.toast.error.message", expectedZhContains: "退出登录" },
    // Create workspace
    { key: "workspace_creation.form.organization_size.just_myself", expectedZhContains: "我" },
    // Create project, join project & member invitations
    { key: "project_id_max_char", params: { max: 10 }, expectedZhContains: "项目 ID 最多只能有 10 个字符" },
    { key: "project.create.cover_upload_error", expectedZhContains: "封面" },
    { key: "project.join_modal.title", expectedZhContains: "加入项目" },
    { key: "project.join_modal.description_prefix", expectedZhContains: "加入项目" },
    { key: "project.join_modal.description_suffix", expectedZhContains: "加入项目" },
    { key: "project.join_modal.join", expectedZhContains: "加入项目" },
    { key: "project.join_modal.joining", expectedZhContains: "正在加入" },
    { key: "project.members.select_member_required", expectedZhContains: "请选择成员" },
    { key: "project.members.toast.added", expectedZhContains: "成功" },
    { key: "common.select_role", expectedZhContains: "选择角色" },
    { key: "common.disabled", expectedZhContains: "禁用" },
  ];

  it("resolves all critical flow keys in zh-CN and switches cleanly to en", async () => {
    await initPromise;
    await setLanguage("zh-CN");

    for (const { key, params, expectedZhContains } of flowKeyChecks) {
      const zhValue = params ? i18nInstance.t(key, params) : i18nInstance.t(key);
      expect(zhValue, `zh-CN key ${key} should not return raw key`).not.toBe(key);
      expect(zhValue, `zh-CN key ${key} should contain ${expectedZhContains}`).toContain(expectedZhContains);
      if (params) {
        expect(zhValue, `zh-CN key ${key} should not leak raw placeholders`).not.toMatch(/\{[a-zA-Z0-9_]+\}/);
      }
    }

    await setLanguage("en");
    for (const { key, params } of flowKeyChecks) {
      const enValue = params ? i18nInstance.t(key, params) : i18nInstance.t(key);
      expect(enValue, `en key ${key} should not return raw key`).not.toBe(key);
      expect(enValue.trim().length, `en key ${key} should be non-empty`).toBeGreaterThan(0);
      if (params) {
        expect(enValue, `en key ${key} should not leak raw placeholders`).not.toMatch(/\{[a-zA-Z0-9_]+\}/);
      }
    }
  });

  it("formats bilingual auth page titles with Plane brand across sign-in, sign-up, password flows, explicit custom titles, and dynamic locale switching", async () => {
    await initPromise;
    const repoRoot = path.resolve(__dirname, "../../../..");
    const webAppMetadata = (await import(
      pathToFileURL(path.join(repoRoot, "apps/web/helpers/app-metadata.helper.ts")).href
    )) as {
      registerPageHeadTitle: (
        id: symbol | string,
        title: string | undefined,
        doc: { title: string },
        t: (key: string) => string
      ) => void;
      unregisterPageHeadTitle: (id: symbol | string, doc: { title: string }, t: (key: string) => string) => void;
      resetActivePageHeadRegistry: () => void;
    };

    const formatAuthTitle = (pageTitle: string): string =>
      i18nInstance.t("app_metadata.web.title_template", { title: pageTitle });

    const routeScenarios: Array<{
      label: string;
      resolveTitle: () => string;
      expectedZh: string;
      expectedEn: string;
    }> = [
      {
        label: "sign-in",
        resolveTitle: () => formatAuthTitle(i18nInstance.t("app_metadata.web.routes.sign_in")),
        expectedZh: "登录 - Plane",
        expectedEn: "Sign in - Plane",
      },
      {
        label: "sign-up",
        resolveTitle: () => formatAuthTitle(i18nInstance.t("app_metadata.web.routes.sign_up")),
        expectedZh: "注册 - Plane",
        expectedEn: "Sign up - Plane",
      },
      {
        label: "forgot-password",
        resolveTitle: () => formatAuthTitle(i18nInstance.t("auth.forgot_password.page_title")),
        expectedZh: "忘记密码 - Plane",
        expectedEn: "Forgot Password - Plane",
      },
      {
        label: "reset-password",
        resolveTitle: () => formatAuthTitle(i18nInstance.t("auth.reset_password.page_title")),
        expectedZh: "重置密码 - Plane",
        expectedEn: "Reset Password - Plane",
      },
      {
        label: "set-password",
        resolveTitle: () => formatAuthTitle(i18nInstance.t("auth.set_password.page_title")),
        expectedZh: "设置密码 - Plane",
        expectedEn: "Set Password - Plane",
      },
    ];

    const doc = { title: "" };
    const headId = "auth-header-title-regression";
    const translateKey = (key: string) => i18nInstance.t(key);

    try {
      webAppMetadata.resetActivePageHeadRegistry();

      // 1. zh-CN: sign-in, sign-up, 3 password flows, and explicit custom title
      await setLanguage("zh-CN");
      for (const scenario of routeScenarios) {
        const renderedTitle = scenario.resolveTitle();
        expect(renderedTitle, `${scenario.label} zh-CN title`).toBe(scenario.expectedZh);
        expect(renderedTitle).not.toMatch(/\{title\}/);
        webAppMetadata.registerPageHeadTitle(headId, renderedTitle, doc, translateKey);
        expect(doc.title).toBe(scenario.expectedZh);
      }

      const customZhTitle = formatAuthTitle("自定义认证页");
      expect(customZhTitle).toBe("自定义认证页 - Plane");
      webAppMetadata.registerPageHeadTitle(headId, customZhTitle, doc, translateKey);
      expect(doc.title).toBe("自定义认证页 - Plane");

      // 2. Dynamic switch zh-CN -> en
      await setLanguage("en");
      for (const scenario of routeScenarios) {
        const renderedTitle = scenario.resolveTitle();
        expect(renderedTitle, `${scenario.label} en title`).toBe(scenario.expectedEn);
        expect(renderedTitle).not.toMatch(/\{title\}/);
        webAppMetadata.registerPageHeadTitle(headId, renderedTitle, doc, translateKey);
        expect(doc.title).toBe(scenario.expectedEn);
      }

      const customEnTitle = formatAuthTitle("Custom Auth Page");
      expect(customEnTitle).toBe("Custom Auth Page - Plane");
      webAppMetadata.registerPageHeadTitle(headId, customEnTitle, doc, translateKey);
      expect(doc.title).toBe("Custom Auth Page - Plane");

      // 3. Dynamic switch en -> zh-CN
      await setLanguage("zh-CN");
      const switchedBackSignIn = formatAuthTitle(i18nInstance.t("app_metadata.web.routes.sign_in"));
      webAppMetadata.registerPageHeadTitle(headId, switchedBackSignIn, doc, translateKey);
      expect(doc.title).toBe("登录 - Plane");
    } finally {
      webAppMetadata.unregisterPageHeadTitle(headId, doc, translateKey);
      webAppMetadata.resetActivePageHeadRegistry();
      await setLanguage("en");
    }
  });

  it("verifies project_id_max_char interpolation, profile-setup backend role values, and switch-account modal localization", () => {
    const repoRoot = path.resolve(__dirname, "../../../..");

    // 1. Both project create & edit forms must derive maxLength, error, tooltip, and aria-label from the same max=10 source
    for (const relPath of [
      "apps/web/components/project/create/common-attributes.tsx",
      "apps/web/components/project/form.tsx",
    ]) {
      const formAst = parseTsxFile(path.join(repoRoot, relPath));
      let declaredMaxLength: number | undefined;
      let foundMaxCharWithParam = false;
      let foundTooltipWithParam = false;
      let foundBareProjectIdMaxOrTooltip = false;

      const visitProjectForm = (node: ts.Node): void => {
        if (
          ts.isVariableDeclaration(node) &&
          ts.isIdentifier(node.name) &&
          node.name.text === "PROJECT_IDENTIFIER_MAX_LENGTH" &&
          node.initializer &&
          ts.isNumericLiteral(node.initializer)
        ) {
          declaredMaxLength = Number(node.initializer.text);
        }
        if (
          ts.isCallExpression(node) &&
          ts.isIdentifier(node.expression) &&
          node.expression.text === "t" &&
          node.arguments.length >= 1 &&
          ts.isStringLiteral(node.arguments[0])
        ) {
          const keyArg = node.arguments[0].text;
          if (keyArg === "project_id_max_char" || keyArg === "project_id_tooltip_content") {
            const secondArg = node.arguments[1];
            const hasMaxProp =
              Boolean(secondArg) &&
              ts.isObjectLiteralExpression(secondArg) &&
              secondArg.properties.some(
                (prop) =>
                  ts.isPropertyAssignment(prop) &&
                  ((ts.isIdentifier(prop.name) && prop.name.text === "max") ||
                    (ts.isStringLiteral(prop.name) && prop.name.text === "max"))
              );
            if (!hasMaxProp) {
              foundBareProjectIdMaxOrTooltip = true;
            } else if (keyArg === "project_id_max_char") {
              foundMaxCharWithParam = true;
            } else {
              foundTooltipWithParam = true;
            }
          }
        }
        ts.forEachChild(node, visitProjectForm);
      };
      visitProjectForm(formAst);

      expect(declaredMaxLength, `${relPath} should define PROJECT_IDENTIFIER_MAX_LENGTH = 10`).toBe(10);
      expect(foundMaxCharWithParam, `${relPath} should pass { max } to project_id_max_char`).toBe(true);
      expect(foundTooltipWithParam, `${relPath} should pass { max } to project_id_tooltip_content`).toBe(true);
      expect(
        foundBareProjectIdMaxOrTooltip,
        `${relPath} must not call project_id_max_char or project_id_tooltip_content without { max }`
      ).toBe(false);
    }

    // 2. profile-setup.tsx must preserve backend USER_ROLE / USER_DOMAIN values and render accessible semantic buttons
    const profileSetupAst = parseTsxFile(path.join(repoRoot, "apps/web/components/onboarding/profile-setup.tsx"));
    const expectedRoleMappings: Array<[string, string]> = [
      ["Individual contributor", "onboarding.profile.role_options.individual_contributor"],
      ["Senior Leader", "onboarding.profile.role_options.senior_leader"],
      ["Manager", "onboarding.profile.role_options.manager"],
      ["Executive", "onboarding.profile.role_options.executive"],
      ["Freelancer", "onboarding.profile.role_options.freelancer"],
      ["Student", "onboarding.profile.role_options.student"],
    ];
    expect(extractValueI18nPairs(profileSetupAst, "USER_ROLE")).toEqual(expectedRoleMappings);

    const expectedDomainMappings: Array<[string, string]> = [
      ["Engineering", "onboarding.profile.domain_options.engineering"],
      ["Product", "onboarding.profile.domain_options.product"],
      ["Marketing", "onboarding.profile.domain_options.marketing"],
      ["Sales", "onboarding.profile.domain_options.sales"],
      ["Operations", "onboarding.profile.domain_options.operations"],
      ["Legal", "onboarding.profile.domain_options.legal"],
      ["Finance", "onboarding.profile.domain_options.finance"],
      ["Human Resources", "onboarding.profile.domain_options.human_resources"],
      ["Project", "onboarding.profile.domain_options.project"],
      ["Other", "onboarding.profile.domain_options.other"],
    ];
    expect(extractValueI18nPairs(profileSetupAst, "USER_DOMAIN")).toEqual(expectedDomainMappings);

    for (const [arrayName, itemVar] of [
      ["USER_ROLE", "userRole"],
      ["USER_DOMAIN", "userDomain"],
    ] as const) {
      const optionElements = findMapCallbackJsxElements(profileSetupAst, arrayName);
      expect(optionElements.length, `${arrayName}.map should render an option element`).toBeGreaterThan(0);

      for (const element of optionElements) {
        const tagName = element.openingElement.tagName.getText(profileSetupAst);
        expect(tagName, `${arrayName}.map option must be a semantic <button>`).toBe("button");
        expect(
          getJsxStringAttrValue(getJsxAttribute(element.openingElement, "type")),
          `${arrayName}.map option button must specify type="button"`
        ).toBe("button");
        expect(
          getJsxAttribute(element.openingElement, "aria-pressed"),
          `${arrayName}.map option button must expose aria-pressed`
        ).toBeDefined();
        expect(
          getJsxAttribute(element.openingElement, "onClick"),
          `${arrayName}.map option button must handle onClick`
        ).toBeDefined();
        expect(element.getText(profileSetupAst)).toContain(`t(${itemVar}.i18nKey)`);
        expect(element.getText(profileSetupAst)).toContain(`${itemVar}.value`);
      }
    }

    // 2b. onboarding/root.tsx must not use an inline array literal default for invitations prop
    const onboardingRootAst = parseTsxFile(path.join(repoRoot, "apps/web/components/onboarding/root.tsx"));
    let foundInvitationsDefault = false;
    const checkInvitationsDefault = (node: ts.Node): void => {
      if (
        ts.isBindingElement(node) &&
        ts.isIdentifier(node.name) &&
        node.name.text === "invitations" &&
        node.initializer
      ) {
        foundInvitationsDefault = true;
        expect(
          ts.isArrayLiteralExpression(node.initializer),
          "OnboardingRoot invitations default prop must use a stable module-level constant, not an inline []"
        ).toBe(false);
        expect(ts.isIdentifier(node.initializer)).toBe(true);
      }
      ts.forEachChild(node, checkInvitationsDefault);
    };
    checkInvitationsDefault(onboardingRootAst);
    expect(foundInvitationsDefault).toBe(true);

    // 3. switch-account-modal.tsx must localize modal copy and error toast
    const switchAccountSrc = fs.readFileSync(
      path.join(repoRoot, "apps/web/components/onboarding/switch-account-modal.tsx"),
      "utf-8"
    );
    expect(switchAccountSrc).toContain('t("onboarding.switch_account.title")');
    expect(switchAccountSrc).toContain('t("onboarding.switch_account.description_prefix")');
    expect(switchAccountSrc).toContain('t("onboarding.switch_account.description_suffix")');
    expect(switchAccountSrc).toContain('t("onboarding.switch_account.switching")');
    expect(switchAccountSrc).toContain('t("common.cancel")');
    expect(switchAccountSrc).toContain('t("auth.sign_out.toast.error.message")');

    // 4. "Just myself" must keep its original backend value in ORGANIZATION_SIZE while localizing display labels
    const workspaceConstantsSrc = fs.readFileSync(path.join(repoRoot, "packages/constants/src/workspace.ts"), "utf-8");
    expect(workspaceConstantsSrc).toContain('"Just myself"');

    for (const relPath of [
      "apps/web/components/workspace/create-workspace-form.tsx",
      "apps/web/components/onboarding/create-workspace.tsx",
      "apps/web/components/onboarding/steps/workspace/create.tsx",
    ]) {
      const src = fs.readFileSync(path.join(repoRoot, relPath), "utf-8");
      expect(src, `${relPath} should compare against raw backend value "Just myself"`).toContain('"Just myself"');
      expect(src, `${relPath} should localize "Just myself" display text`).toContain(
        't("workspace_creation.form.organization_size.just_myself")'
      );
    }

    // 5. forgot-password and set-password must localize error toasts instead of passing through raw English err.error
    const forgotPasswordSrc = fs.readFileSync(
      path.join(repoRoot, "apps/web/components/account/auth-forms/forgot-password.tsx"),
      "utf-8"
    );
    expect(forgotPasswordSrc).toContain(
      'getLocalizedAuthToastErrorMessage(err, t, "auth.forgot_password.toast.error.message")'
    );
    expect(forgotPasswordSrc).not.toContain("err?.error");

    const setPasswordSrc = fs.readFileSync(
      path.join(repoRoot, "apps/web/components/account/auth-forms/set-password.tsx"),
      "utf-8"
    );
    expect(setPasswordSrc).toContain('getLocalizedAuthToastErrorMessage(error, t, "common.errors.default.message")');
    expect(setPasswordSrc).not.toContain("err.error");

    // 6. join-project-modal & send-project-invitation-modal & cover upload error localization
    const joinProjectSrc = fs.readFileSync(
      path.join(repoRoot, "apps/web/components/project/join-project-modal.tsx"),
      "utf-8"
    );
    expect(joinProjectSrc).toContain('t("project.join_modal.description_prefix")');
    expect(joinProjectSrc).toContain('t("project.join_modal.description_suffix")');
    expect(joinProjectSrc).toContain('t("project.join_modal.join")');
    expect(joinProjectSrc).toContain('t("project.join_modal.joining")');
    expect(joinProjectSrc).toContain('t("common.cancel")');
    expect(joinProjectSrc).toContain("{project?.name}");
    expect(joinProjectSrc).not.toContain('label="Cancel"');
    expect(joinProjectSrc).not.toContain('"Join Project"');

    const inviteProjectSrc = fs.readFileSync(
      path.join(repoRoot, "apps/web/components/project/send-project-invitation-modal.tsx"),
      "utf-8"
    );
    expect(inviteProjectSrc).toContain("ROLE_DETAILS");
    expect(inviteProjectSrc).toContain('t("project.members.select_member_required")');
    expect(inviteProjectSrc).toContain('t("common.select_role")');
    expect(inviteProjectSrc).not.toContain('"Select role"');
    expect(inviteProjectSrc).not.toContain('"Select Role"');
    expect(inviteProjectSrc).not.toContain('"Please select a member"');

    const createProjectRootSrc = fs.readFileSync(
      path.join(repoRoot, "apps/web/components/projects/create/root.tsx"),
      "utf-8"
    );
    expect(createProjectRootSrc).toContain(
      'resolveLocalizedErrorMessage(error, t("project.create.cover_upload_error"), currentLocale)'
    );

    // 7. authentication.helper.tsx has no hardcoded English errorCodeMessages map & preserves links
    const authHelperSrc = fs.readFileSync(path.join(repoRoot, "apps/web/helpers/authentication.helper.tsx"), "utf-8");
    expect(authHelperSrc).not.toContain("errorCodeMessages");
    expect(authHelperSrc).toContain("BANNER_ALERT_ERROR_CODES");
    expect(authHelperSrc).toContain("withNextPath(`/sign-in");
    expect(authHelperSrc).toContain("withNextPath(`/${email");
    expect(authHelperSrc).toContain("`/admin`");

    // 8. Kept auth layout.tsx files must not export static hardcoded English title literals (while allowing dynamic
    // t(...) bilingual titles), and must preserve robots, real localized page titles, "- Plane" brand suffix,
    // and language-switch reactivity via AuthHeader/PageHead
    const staticTitleSample = ts.createSourceFile(
      "static-title.tsx",
      `export const meta = () => [{ title: "Forgot Password - Plane" }, { title: 'Sign up - Plane' }];`,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX
    );
    expect(findHardcodedMetaTitleLiterals(staticTitleSample)).toEqual(["Forgot Password - Plane", "Sign up - Plane"]);

    const dynamicTitleSample = ts.createSourceFile(
      "dynamic-title.tsx",
      `export const meta = () => [{ title: t("app_metadata.web.routes.sign_up_title") }];`,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX
    );
    expect(findHardcodedMetaTitleLiterals(dynamicTitleSample)).toEqual([]);

    for (const relPath of [
      "apps/web/app/(all)/accounts/forgot-password/layout.tsx",
      "apps/web/app/(all)/accounts/reset-password/layout.tsx",
      "apps/web/app/(all)/accounts/set-password/layout.tsx",
      "apps/web/app/(all)/sign-up/layout.tsx",
    ]) {
      const layoutAst = parseTsxFile(path.join(repoRoot, relPath));
      expect(
        findHardcodedMetaTitleLiterals(layoutAst),
        `${relPath} must not export hardcoded static English title meta`
      ).toEqual([]);
    }

    const signUpLayoutSrc = fs.readFileSync(path.join(repoRoot, "apps/web/app/(all)/sign-up/layout.tsx"), "utf-8");
    expect(signUpLayoutSrc, "sign-up/layout.tsx must preserve robots meta").toContain(
      '{ name: "robots", content: "index, nofollow" }'
    );

    for (const [relPath, expectedTitleKey] of [
      ["apps/web/app/(all)/accounts/forgot-password/page.tsx", "auth.forgot_password.page_title"],
      ["apps/web/app/(all)/accounts/reset-password/page.tsx", "auth.reset_password.page_title"],
      ["apps/web/app/(all)/accounts/set-password/page.tsx", "auth.set_password.page_title"],
    ] as const) {
      const pageSrc = fs.readFileSync(path.join(repoRoot, relPath), "utf-8");
      expect(pageSrc, `${relPath} must pass localized pageTitle to AuthHeader`).toContain(
        `pageTitle={t("${expectedTitleKey}")}`
      );
    }

    const authHeaderAst = parseTsxFile(path.join(repoRoot, "apps/web/components/auth-screens/header.tsx"));
    let foundPageHeadTemplateCall = false;
    let foundHardcodedPlaneSuffix = false;
    let foundUseTranslationCall = false;
    const visitAuthHeader = (node: ts.Node): void => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "useTranslation") {
        foundUseTranslationCall = true;
      }
      if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && node.text.includes("- Plane")) {
        foundHardcodedPlaneSuffix = true;
      }
      if (
        ts.isTemplateExpression(node) &&
        (node.head.text.includes("- Plane") || node.templateSpans.some((span) => span.literal.text.includes("- Plane")))
      ) {
        foundHardcodedPlaneSuffix = true;
      }
      if (ts.isJsxSelfClosingElement(node) && node.tagName.getText(authHeaderAst) === "PageHead") {
        const titleAttr = getJsxAttribute(node, "title");
        if (
          titleAttr?.initializer &&
          ts.isJsxExpression(titleAttr.initializer) &&
          titleAttr.initializer.expression &&
          ts.isCallExpression(titleAttr.initializer.expression) &&
          ts.isIdentifier(titleAttr.initializer.expression.expression) &&
          titleAttr.initializer.expression.expression.text === "t" &&
          titleAttr.initializer.expression.arguments.length >= 2 &&
          ts.isStringLiteral(titleAttr.initializer.expression.arguments[0]) &&
          titleAttr.initializer.expression.arguments[0].text === "app_metadata.web.title_template"
        ) {
          foundPageHeadTemplateCall = true;
        }
      }
      ts.forEachChild(node, visitAuthHeader);
    };
    visitAuthHeader(authHeaderAst);

    expect(foundUseTranslationCall, "AuthHeader/AuthHeaderBase must call useTranslation() for dynamic switching").toBe(
      true
    );
    expect(
      foundPageHeadTemplateCall,
      "AuthHeaderBase must pass bilingual app_metadata.web.title_template call to <PageHead title={...} />"
    ).toBe(true);
    expect(
      foundHardcodedPlaneSuffix,
      "apps/web/components/auth-screens/header.tsx must not hardcode or concatenate '- Plane'"
    ).toBe(false);
  });

  it("aligns project ID rules, 255-character limits, and workspace slug validation errors across en and zh-CN", async () => {
    await initPromise;
    const repoRoot = path.resolve(__dirname, "../../../..");

    const utilsProject = (await import(pathToFileURL(path.join(repoRoot, "packages/utils/src/project.ts")).href)) as {
      projectIdentifierSanitizer: (identifier: string) => string;
    };
    const utilsValidation = (await import(
      pathToFileURL(path.join(repoRoot, "packages/utils/src/validation.ts")).href
    )) as {
      SPECIAL_CHARACTERS: string;
      validateSlug: (slug: string) => true | string;
    };
    const workspaceSlugHelper = (await import(
      pathToFileURL(path.join(repoRoot, "apps/web/helpers/workspace-slug.helper.ts")).href
    )) as {
      getWorkspaceSlugValidationErrorKey: (slug: string) => string | null;
      translateWorkspaceSlugError: (
        t: typeof i18nInstance.t,
        validationErrorKey: string | null | undefined,
        fieldErrorType?: string,
        fallbackFieldMessage?: string
      ) => string | null;
    };

    try {
      // 1. Project ID production sanitizer & bilingual tooltip/allowed-char copy
      expect(utilsProject.projectIdentifierSanitizer("AB示例Ç01")).toBe("ABÇ01");

      await setLanguage("zh-CN");
      expect(i18nInstance.t("project_id_tooltip_content", { max: 10 })).toBe(
        "帮助您唯一标识项目中的工作项。最多 10 个字符。"
      );
      expect(i18nInstance.t("project_id_tooltip_content", { max: 10 })).not.toContain("50");
      expect(i18nInstance.t("project_id_max_char", { max: 10 })).toBe("项目 ID 最多只能有 10 个字符");
      expect(i18nInstance.t("only_alphanumeric_non_latin_characters_allowed")).not.toContain("非拉丁");
      expect(i18nInstance.t("only_alphanumeric_non_latin_characters_allowed")).toContain("Ç");
      expect(i18nInstance.t("project_id_allowed_char")).not.toContain("非拉丁");
      expect(i18nInstance.t("project_id_allowed_char")).toContain("A-Z");

      // 2. Title, page name, and label 255-character limits (inclusive of 255, unified number spacing)
      expect(i18nInstance.t("title_should_be_less_than_255_characters")).toBe("标题不能超过 255 个字符");
      expect(i18nInstance.t("page_create_modal.errors.name_max_length")).toBe("名称不能超过 255 个字符");
      expect(i18nInstance.t("project_settings.labels.label_max_char")).toBe("标签名称不应超过 255 个字符");

      // 3. Workspace slug production validation & bilingual error mapping
      expect(utilsValidation.validateSlug("项目_123")).toBe(true);
      expect(workspaceSlugHelper.getWorkspaceSlugValidationErrorKey("项目_123")).toBeNull();
      expect(workspaceSlugHelper.translateWorkspaceSlugError(i18nInstance.t, null)).toBeNull();

      const emptyKey = workspaceSlugHelper.getWorkspaceSlugValidationErrorKey("   ");
      expect(emptyKey).toBe("validation.slug.required");
      expect(workspaceSlugHelper.translateWorkspaceSlugError(i18nInstance.t, emptyKey, "required")).toBe(
        "URL 为必填项"
      );

      const overLimitKey = workspaceSlugHelper.getWorkspaceSlugValidationErrorKey("a".repeat(49));
      expect(overLimitKey).toBe("validation.slug.max_length");
      expect(workspaceSlugHelper.translateWorkspaceSlugError(i18nInstance.t, overLimitKey, "maxLength")).toBe(
        "URL 不能超过 48 个字符"
      );

      const specialCharKey = workspaceSlugHelper.getWorkspaceSlugValidationErrorKey("team<1>");
      expect(specialCharKey).toBe("validation.slug.special_characters");
      const zhSpecialMsg = workspaceSlugHelper.translateWorkspaceSlugError(i18nInstance.t, specialCharKey);
      expect(zhSpecialMsg).toContain(utilsValidation.SPECIAL_CHARACTERS);
      expect(zhSpecialMsg).not.toContain("{characters}");

      const disallowedCharKey = workspaceSlugHelper.getWorkspaceSlugValidationErrorKey("team.1");
      expect(disallowedCharKey).toBe("validation.slug.allowed_characters");
      const zhAllowedMsg = workspaceSlugHelper.translateWorkspaceSlugError(i18nInstance.t, disallowedCharKey);
      expect(zhAllowedMsg).toBe("URL 只能包含字母、数字、连字符和下划线");

      const spaceCharKey = workspaceSlugHelper.getWorkspaceSlugValidationErrorKey("xx aa");
      expect(spaceCharKey).toBe("workspace_creation.errors.validation.url_no_spaces");
      expect(workspaceSlugHelper.translateWorkspaceSlugError(i18nInstance.t, spaceCharKey)).toBe(
        "URL 不能包含空格，请仅使用字母、数字、连字符（“-”）或下划线（“_”）。"
      );

      // Dynamic locale switch zh-CN -> en re-translates all three categories accurately
      await setLanguage("en");
      expect(i18nInstance.t("project_id_tooltip_content", { max: 10 })).toBe(
        "Helps you identify work items in the project uniquely. Max 10 characters."
      );
      expect(i18nInstance.t("project_id_tooltip_content", { max: 10 })).not.toContain("50");
      expect(i18nInstance.t("only_alphanumeric_non_latin_characters_allowed")).not.toMatch(/non-latin/i);
      expect(i18nInstance.t("only_alphanumeric_non_latin_characters_allowed")).toContain("Ç");
      expect(i18nInstance.t("project_id_allowed_char")).not.toMatch(/non-latin/i);
      expect(i18nInstance.t("title_should_be_less_than_255_characters")).toBe("Title cannot exceed 255 characters");
      expect(i18nInstance.t("page_create_modal.errors.name_max_length")).toBe("Name cannot exceed 255 characters");
      expect(i18nInstance.t("project_settings.labels.label_max_char")).toBe(
        "Label name should not exceed 255 characters"
      );

      expect(workspaceSlugHelper.translateWorkspaceSlugError(i18nInstance.t, emptyKey, "required")).toBe(
        "Slug is required"
      );
      expect(workspaceSlugHelper.translateWorkspaceSlugError(i18nInstance.t, overLimitKey, "maxLength")).toBe(
        "Slug must be 48 characters or less"
      );
      const enSpecialMsg = workspaceSlugHelper.translateWorkspaceSlugError(i18nInstance.t, specialCharKey);
      expect(enSpecialMsg).toContain(utilsValidation.SPECIAL_CHARACTERS);
      expect(enSpecialMsg).not.toContain("{characters}");
      expect(workspaceSlugHelper.translateWorkspaceSlugError(i18nInstance.t, disallowedCharKey)).toBe(
        "Slug can only contain letters, numbers, hyphens, and underscores"
      );
      expect(workspaceSlugHelper.translateWorkspaceSlugError(i18nInstance.t, spaceCharKey)).toBe(
        "URL cannot contain spaces. Use letters, numbers, hyphens ('-'), or underscores ('_') instead."
      );

      // Verify all three workspace creation forms delegate slug validation display to the shared helper
      // and scope validation errors to the active slug value
      for (const relPath of [
        "apps/web/components/onboarding/create-workspace.tsx",
        "apps/web/components/onboarding/steps/workspace/create.tsx",
        "apps/web/components/workspace/create-workspace-form.tsx",
      ]) {
        const src = fs.readFileSync(path.join(repoRoot, relPath), "utf-8");
        expect(src, `${relPath} should use createWorkspaceSlugValidationError`).toContain(
          "createWorkspaceSlugValidationError"
        );
        expect(src, `${relPath} should use getActiveWorkspaceSlugValidationErrorKey`).toContain(
          "getActiveWorkspaceSlugValidationErrorKey"
        );
        expect(src, `${relPath} should use translateWorkspaceSlugError`).toContain("translateWorkspaceSlugError");
        expect(src, `${relPath} should not collapse all slug failures into url_alphanumeric`).not.toContain(
          "workspace_creation.errors.validation.url_alphanumeric"
        );
      }
    } finally {
      await setLanguage("en");
    }
  }, 20_000);
});
