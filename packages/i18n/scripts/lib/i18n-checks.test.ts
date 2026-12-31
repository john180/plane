/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { describe, expect, it } from "vitest";
import { inspectAddedWebLine, scanUnifiedDiff } from "./web-diff-check.js";
import { checkZhCnValues, classifyZhCnIssues, isAllowedSameAsEnglish, parsePlaceholders } from "./zh-cn-checks.js";

describe("zh-CN value and placeholder checks", () => {
  it("passes valid zh-CN entries including intentional both-empty and Chinese plural simplification", () => {
    const en = new Map<string, unknown>([
      ["auth.errors.5030.message.suffix", " now."],
      ["auth.sign_in.header.step.email.sub_header", ""],
      ["wiki.page_count", "This collection has {pageCount} {pageCount, plural, one {page} other {pages}}."],
      ["greeting", "Hello {{name}}, you have {count} items."],
    ]);
    const zh = new Map<string, unknown>([
      ["auth.errors.5030.message.suffix", "。"],
      ["auth.sign_in.header.step.email.sub_header", ""],
      ["wiki.page_count", "此集合中有 {pageCount} 个页面。"],
      ["greeting", "你好 {{name}}，您有 {count} 个项目。"],
    ]);

    expect(checkZhCnValues(en, zh)).toEqual([]);
  });

  it("detects blank or whitespace-only zh-CN values when en is non-empty", () => {
    const en = new Map<string, unknown>([
      ["auth.errors.5030.message.suffix", " now."],
      ["auth.errors.5180.message.suffix", " now."],
    ]);
    const zh = new Map<string, unknown>([
      ["auth.errors.5030.message.suffix", ""],
      ["auth.errors.5180.message.suffix", "   "],
    ]);

    const issues = checkZhCnValues(en, zh);
    expect(issues).toHaveLength(2);
    expect(issues.map((i) => i.kind)).toEqual(["blank_value", "blank_value"]);
  });

  it("detects missing, extra, and style-mismatched placeholders and ICU syntax errors", () => {
    const en = new Map<string, unknown>([
      ["missing_param", "Please contact {contact}."],
      ["extra_param", "Welcome {name}."],
      ["style_mismatch", "Hello {{user}}."],
      ["bad_icu_unclosed", "Count: {count}"],
      ["bad_icu_missing_other", "{count, plural, one {Item} other {Items}}"],
    ]);
    const zh = new Map<string, unknown>([
      ["missing_param", "请联系管理员。"],
      ["extra_param", "欢迎 {name} ({role})。"],
      ["style_mismatch", "你好 {user}。"],
      ["bad_icu_unclosed", "数量：{count"],
      ["bad_icu_missing_other", "{count, plural, one {项目}}"],
    ]);

    const issues = checkZhCnValues(en, zh);
    const byKey = new Map(issues.map((i) => [i.key, i]));

    expect(byKey.get("missing_param")?.kind).toBe("placeholder_mismatch");
    expect(byKey.get("extra_param")?.kind).toBe("placeholder_mismatch");
    expect(byKey.get("style_mismatch")?.kind).toBe("placeholder_mismatch");
    expect(byKey.get("bad_icu_unclosed")?.kind).toBe("icu_syntax_error");
    expect(byKey.get("bad_icu_missing_other")?.kind).toBe("icu_syntax_error");
  });

  it("recognizes confirmed brand names and technical terms as allowed same-as-English", () => {
    expect(isAllowedSameAsEnglish("Plane")).toBe(true);
    expect(isAllowedSameAsEnglish("GitHub Enterprise")).toBe(true);
    expect(isAllowedSameAsEnglish("JWKS URL")).toBe(true);
    expect(isAllowedSameAsEnglish("https://plane.so")).toBe(true);
    expect(isAllowedSameAsEnglish("name@company.com")).toBe(true);
    expect(isAllowedSameAsEnglish("Your profile")).toBe(false);
  });

  it("separates newly introduced regressions from pre-existing baseline issues", () => {
    const baseline = checkZhCnValues(
      new Map([["legacy.import", "Imported {count} member{plural}."]]),
      new Map([["legacy.import", "已导入 {count} 名成员。"]])
    );
    const current = checkZhCnValues(
      new Map([
        ["legacy.import", "Imported {count} member{plural}."],
        ["new.empty", "Continue"],
      ]),
      new Map([
        ["legacy.import", "已导入 {count} 名成员。"],
        ["new.empty", ""],
      ])
    );

    const classified = classifyZhCnIssues(current, baseline);
    expect(classified.historicalIssues.map((i) => i.key)).toEqual(["legacy.import"]);
    expect(classified.newIssues.map((i) => i.key)).toEqual(["new.empty"]);
  });

  it("parses nested ICU plural branches without misidentifying branch text as variables", () => {
    const parsed = parsePlaceholders("{count, plural, one {View} other {Views}}");
    expect(parsed.errors).toEqual([]);
    expect(parsed.placeholders).toEqual(["{count}"]);
  });
});

describe("web diff hardcoded English check", () => {
  it("flags high-confidence hardcoded user-visible English in newly added lines", () => {
    const diff = [
      "diff --git a/apps/web/core/components/demo.tsx b/apps/web/core/components/demo.tsx",
      "--- a/apps/web/core/components/demo.tsx",
      "+++ b/apps/web/core/components/demo.tsx",
      "@@ -10,0 +11,4 @@",
      "+<button>Save changes now</button>",
      '+<input placeholder="Enter your email address" />',
      '+setToast({ type: TOAST_TYPE.ERROR, title: "Sign in failed", message: "Please try again later." });',
      "+<button>Cancel</button>",
    ].join("\n");

    const result = scanUnifiedDiff(diff);
    expect(result.scannedFiles).toBe(1);
    expect(result.highConfidence).toHaveLength(4);
    expect(result.lowConfidence).toHaveLength(1);
    expect(result.lowConfidence[0]?.text).toBe("Cancel");
  });

  it("excludes code, logs, errors, brands, i18n calls, Chinese text, and user input expressions", () => {
    const file = "apps/web/core/components/demo.tsx";
    const safeLines = [
      "// Sign in failed comment",
      'import { Button } from "@plane/propel/button";',
      'console.error("Failed to fetch workspace members");',
      'throw new Error("Invalid session token");',
      '<div className="flex items-center gap-2" data-testid="sign-in-button">',
      "<span>Plane AI</span>",
      "<span>GitHub Enterprise</span>",
      '<span>{t("auth.errors.5030.title")}</span>',
      "<span>{userInput}</span>",
      "<button>立即登录</button>",
      '<input placeholder="name@company.com" />',
      "<p>Temporary debug copy</p> // i18n-ignore",
    ];

    for (const [idx, line] of safeLines.entries()) {
      expect(inspectAddedWebLine(file, idx + 1, line), `line: ${line}`).toEqual([]);
    }
  });
});
