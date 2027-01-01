/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { describe, expect, it } from "vitest";
import { parseCliArgs, runSyncCheck } from "../sync-check.js";
import type { LocaleData } from "./locale-io.js";
import { inspectAddedWebLine, scanUnifiedDiff } from "./web-diff-check.js";
import { checkZhCnValues, classifyZhCnIssues, isAllowedSameAsEnglish, parsePlaceholders } from "./zh-cn-checks.js";

function makeLocaleData(locale: string, entries: Record<string, unknown>): LocaleData {
  const values = new Map<string, unknown>(Object.entries(entries));
  const keys = new Set<string>(values.keys());
  const keyToNamespace = new Map<string, string>();
  for (const key of keys) {
    keyToNamespace.set(key, "common.json");
  }
  return {
    locale,
    namespaces: [{ name: "common", keys, values, data: entries }],
    allKeys: keys,
    allValues: values,
    keyToNamespace,
  };
}

describe("zh-CN value and placeholder checks", () => {
  it("passes valid zh-CN entries including intentional both-empty and Chinese plural simplification", () => {
    const en = new Map<string, unknown>([
      ["auth.errors.5030.message.suffix", " now."],
      ["auth.sign_in.header.step.email.sub_header", ""],
      ["wiki.page_count", "This collection has {pageCount} {pageCount, plural, one {page} other {pages}}."],
      ["greeting", "Hello {{name}}, you have {count} items."],
      ["nested_icu_branch", "{n, plural, one {{name}} other {{name}}}"],
    ]);
    const zh = new Map<string, unknown>([
      ["auth.errors.5030.message.suffix", "。"],
      ["auth.sign_in.header.step.email.sub_header", ""],
      ["wiki.page_count", "此集合中有 {pageCount} 个页面。"],
      ["greeting", "你好 {{name}}，您有 {count} 个项目。"],
      ["nested_icu_branch", "{n, plural, one {{name}} other {{name}}}"],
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

  it("detects null and other non-string zh-CN values when en is a non-empty string", () => {
    const en = new Map<string, unknown>([
      ["null_val", "Continue"],
      ["num_val", "Retry"],
      ["bool_val", "Enabled"],
      ["array_val", "Items"],
      ["both_empty_like", ""],
    ]);
    const zh = new Map<string, unknown>([
      ["null_val", null],
      ["num_val", 42],
      ["bool_val", true],
      ["array_val", ["a", "b"]],
      ["both_empty_like", null],
    ]);

    const issues = checkZhCnValues(en, zh);
    const byKey = new Map(issues.map((i) => [i.key, i]));

    expect(issues).toHaveLength(4);
    expect(byKey.get("null_val")?.kind).toBe("non_string_value");
    expect(byKey.get("null_val")?.zhValue).toBeNull();
    expect(byKey.get("num_val")?.kind).toBe("non_string_value");
    expect(byKey.get("bool_val")?.kind).toBe("non_string_value");
    expect(byKey.get("array_val")?.kind).toBe("non_string_value");
    expect(byKey.has("both_empty_like")).toBe(false);
  });

  it("detects missing, extra, and style-mismatched placeholders and ICU syntax errors", () => {
    const en = new Map<string, unknown>([
      ["missing_param", "Please contact {contact}."],
      ["extra_param", "Welcome {name}."],
      ["style_mismatch", "Hello {{user}}."],
      ["bad_icu_unclosed", "Count: {count}"],
      ["bad_icu_missing_other", "{count, plural, one {Item} other {Items}}"],
      ["bad_double_brace", "Hello {{user}}."],
    ]);
    const zh = new Map<string, unknown>([
      ["missing_param", "请联系管理员。"],
      ["extra_param", "欢迎 {name} ({role})。"],
      ["style_mismatch", "你好 {user}。"],
      ["bad_icu_unclosed", "数量：{count"],
      ["bad_icu_missing_other", "{count, plural, one {项目}}"],
      ["bad_double_brace", "你好 {{user}。"],
    ]);

    const issues = checkZhCnValues(en, zh);
    const byKey = new Map(issues.map((i) => [i.key, i]));

    expect(byKey.get("missing_param")?.kind).toBe("placeholder_mismatch");
    expect(byKey.get("extra_param")?.kind).toBe("placeholder_mismatch");
    expect(byKey.get("style_mismatch")?.kind).toBe("placeholder_mismatch");
    expect(byKey.get("bad_icu_unclosed")?.kind).toBe("icu_syntax_error");
    expect(byKey.get("bad_icu_missing_other")?.kind).toBe("icu_syntax_error");
    expect(byKey.get("bad_double_brace")?.kind).toBe("icu_syntax_error");
  });

  it("recognizes confirmed brand names, technical terms, and placeholder-only strings safely in linear time", () => {
    expect(isAllowedSameAsEnglish("Plane")).toBe(true);
    expect(isAllowedSameAsEnglish("GitHub Enterprise")).toBe(true);
    expect(isAllowedSameAsEnglish("JWKS URL")).toBe(true);
    expect(isAllowedSameAsEnglish("https://plane.so")).toBe(true);
    expect(isAllowedSameAsEnglish("name@company.com")).toBe(true);
    expect(isAllowedSameAsEnglish("")).toBe(true);
    expect(isAllowedSameAsEnglish("   \t  ")).toBe(true);
    expect(isAllowedSameAsEnglish("{count}")).toBe(true);
    expect(isAllowedSameAsEnglish("{{name}}")).toBe(true);
    expect(isAllowedSameAsEnglish("({first} / {{second}}) - {third}!")).toBe(true);
    expect(isAllowedSameAsEnglish("{count} items")).toBe(false);
    expect(isAllowedSameAsEnglish("Your profile")).toBe(false);

    // Regression guard against ReDoS with repeated tabs / whitespace + trailing non-matching character
    const longTabs = `${"\t".repeat(50_000)}x`;
    const startedAt = performance.now();
    expect(isAllowedSameAsEnglish(longTabs)).toBe(false);
    expect(performance.now() - startedAt).toBeLessThan(100);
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

  it("parses nested ICU plural branches and standalone double-brace placeholders contextually", () => {
    const simplePlural = parsePlaceholders("{count, plural, one {View} other {Views}}");
    expect(simplePlural.errors).toEqual([]);
    expect(simplePlural.placeholders).toEqual(["{count}"]);

    // Nested ICU argument inside plural branch: `one {{name}}` is branch `{` + `{name}` + branch `}`
    const nestedIcuArg = parsePlaceholders("{n, plural, one {{name}} other {{name}}}");
    expect(nestedIcuArg.errors).toEqual([]);
    expect(nestedIcuArg.placeholders).toEqual(["{name}", "{n}"]);

    // Standalone i18next double-brace placeholder
    const standaloneDoubleBrace = parsePlaceholders("Hello {{name}}, welcome to {{workspace}}.");
    expect(standaloneDoubleBrace.errors).toEqual([]);
    expect(standaloneDoubleBrace.placeholders).toEqual(["{{name}}", "{{workspace}}"]);

    // Mixed ICU branch with double-brace interpolation inside branch text
    const mixedBranch = parsePlaceholders("{n, plural, one {Hello {{name}}} other {Hi {{name}}}}");
    expect(mixedBranch.errors).toEqual([]);
    expect(mixedBranch.placeholders).toEqual(["{n}", "{{name}}"]);
  });
});

describe("sync-check strict --base error handling and local report behavior", () => {
  const enLocale = makeLocaleData("en", { greeting: "Hello" });
  const zhLocale = makeLocaleData("zh-CN", { greeting: "你好" });

  function makeBaseDeps(overrides: Parameters<typeof runSyncCheck>[1] = {}) {
    return {
      localesDir: "/mock/locales",
      repoRoot: "/mock/repo",
      listLocales: () => ["en", "zh-CN"],
      loadLocale: (locale: string) => (locale === "en" ? enLocale : zhLocale),
      resolveMergeBase: () => ({ mergeBase: "abc123456789", label: "origin/preview (abc123456)" }),
      loadLocaleFromGit: (_ref: string, locale: string) => (locale === "en" ? enLocale : zhLocale),
      runWebDiffCheck: () => ({ scannedFiles: 0, highConfidence: [], lowConfidence: [] }),
      log: () => {},
      error: () => {},
      ...overrides,
    };
  }

  it("rejects missing or empty --base values in CLI parsing", () => {
    expect(() => parseCliArgs(["--ci", "--base"], {})).toThrow(/--base/);
    expect(() => parseCliArgs(["--ci", "--base="], {})).toThrow(/--base=/);
    expect(() => parseCliArgs(["--base", "--ci"], {})).toThrow(/--base/);
    expect(parseCliArgs(["--ci", "--base", "origin/preview"], {})).toEqual({
      ciMode: true,
      baseRef: "origin/preview",
      skipWebDiff: false,
    });
  });

  it("fails with non-zero exit code when explicit --base cannot be resolved", () => {
    const errors: string[] = [];
    const result = runSyncCheck(
      { ciMode: true, baseRef: "refs/heads/nonexistent", skipWebDiff: false },
      makeBaseDeps({
        resolveMergeBase: () => ({ mergeBase: null, label: null }),
        error: (...args) => errors.push(args.map(String).join(" ")),
      })
    );

    expect(result.exitCode).toBe(1);
    expect(result.fatalErrors.some((e) => e.includes("merge-base"))).toBe(true);
    expect(errors.join("\n")).toContain("refs/heads/nonexistent");
  });

  it("fails with non-zero exit code when baseline locale snapshot is missing for explicit --base", () => {
    const result = runSyncCheck(
      { ciMode: true, baseRef: "origin/preview", skipWebDiff: false },
      makeBaseDeps({
        loadLocaleFromGit: (_ref, locale) => (locale === "en" ? enLocale : null),
      })
    );

    expect(result.exitCode).toBe(1);
    expect(result.fatalErrors.some((e) => e.includes("snapshot unavailable") && e.includes("zh-CN"))).toBe(true);
  });

  it("fails with non-zero exit code when git diff fails for explicit --base", () => {
    const result = runSyncCheck(
      { ciMode: true, baseRef: "origin/preview", skipWebDiff: false },
      makeBaseDeps({
        runWebDiffCheck: () => {
          throw new Error("fatal: bad object");
        },
      })
    );

    expect(result.exitCode).toBe(1);
    expect(result.fatalErrors.some((e) => e.includes("git diff failed") && e.includes("bad object"))).toBe(true);
  });

  it("fails with non-zero exit code when zh-CN locale directory is missing in CI or explicit --base mode", () => {
    const result = runSyncCheck(
      { ciMode: true, baseRef: "origin/preview", skipWebDiff: false },
      makeBaseDeps({
        listLocales: () => ["en"],
      })
    );

    expect(result.exitCode).toBe(1);
    expect(result.hasFailure).toBe(true);
    expect(result.fatalErrors.some((e) => e.includes("zh-CN"))).toBe(true);
  });

  it("fails with non-zero exit code when en locale directory is missing in CI mode", () => {
    const errors: string[] = [];
    const result = runSyncCheck(
      { ciMode: true, baseRef: null, skipWebDiff: true },
      makeBaseDeps({
        listLocales: () => ["zh-CN"],
        error: (...args) => errors.push(args.map(String).join(" ")),
      })
    );

    expect(result.exitCode).toBe(1);
    expect(result.hasFailure).toBe(true);
    expect(result.fatalErrors.some((e) => e.includes("en"))).toBe(true);
    expect(errors.join("\n")).toContain("en");
  });

  it("rejects adding a third complete locale directory in CI mode", () => {
    const frLocale = makeLocaleData("fr", { greeting: "Bonjour" });
    const logs: string[] = [];
    const result = runSyncCheck(
      { ciMode: true, baseRef: "origin/preview", skipWebDiff: false },
      makeBaseDeps({
        listLocales: () => ["en", "fr", "zh-CN"],
        loadLocale: (locale: string) => {
          if (locale === "en") return enLocale;
          if (locale === "zh-CN") return zhLocale;
          return frLocale;
        },
        log: (...args) => logs.push(args.map(String).join(" ")),
      })
    );

    expect(result.exitCode).toBe(1);
    expect(result.hasFailure).toBe(true);
    expect(logs.join("\n")).toContain("UNSUPPORTED LOCALES");
    expect(logs.join("\n")).toContain("fr");
  });

  it("preserves non-failing local report mode when --base and --ci are not passed", () => {
    const logs: string[] = [];
    const result = runSyncCheck(
      { ciMode: false, baseRef: null, skipWebDiff: false },
      makeBaseDeps({
        resolveMergeBase: () => ({ mergeBase: null, label: null }),
        log: (...args) => logs.push(args.map(String).join(" ")),
      })
    );

    expect(result.exitCode).toBe(0);
    expect(result.fatalErrors).toEqual([]);
    expect(logs.join("\n")).toContain("full check without merge-base baseline");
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
