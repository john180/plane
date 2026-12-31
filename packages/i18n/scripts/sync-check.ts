/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// Usage:
//   tsx packages/i18n/scripts/sync-check.ts                        # Report only
//   tsx packages/i18n/scripts/sync-check.ts --ci                   # Exit 1 if issues found
//   tsx packages/i18n/scripts/sync-check.ts --ci --base origin/preview  # Compare against merge-base

import { execFileSync } from "node:child_process";
import type { LocaleData } from "./lib/locale-io.js";
import { LOCALES_DIR, REPO_ROOT, listLocales, loadLocale, loadLocaleFromGit } from "./lib/locale-io.js";
import { runWebDiffCheck } from "./lib/web-diff-check.js";
import { checkZhCnValues, classifyZhCnIssues } from "./lib/zh-cn-checks.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Format a number with commas (e.g. 7712 -> "7,712"). */
function fmt(n: number): string {
  return n.toLocaleString("en-US");
}

// ---------------------------------------------------------------------------
// Checks
// ---------------------------------------------------------------------------

interface CollisionEntry {
  key: string;
  files: string[];
}

/** Cross-namespace collision check: same flattened key in multiple namespace files. */
function findCollisions(localeData: LocaleData): CollisionEntry[] {
  const keyToFiles = new Map<string, string[]>();
  for (const ns of localeData.namespaces) {
    for (const key of ns.keys) {
      const existing = keyToFiles.get(key);
      if (existing) {
        existing.push(`${ns.name}.json`);
      } else {
        keyToFiles.set(key, [`${ns.name}.json`]);
      }
    }
  }

  const collisions: CollisionEntry[] = [];
  for (const [key, files] of keyToFiles) {
    if (files.length > 1) {
      collisions.push({ key, files });
    }
  }
  return collisions.toSorted((a, b) => a.key.localeCompare(b.key));
}

interface PathConflict {
  leaf: string;
  branch: string;
}

/** Path conflict check: a key is both a leaf AND a prefix of another key. */
function findPathConflicts(localeData: LocaleData): PathConflict[] {
  const allKeysArray = [...localeData.allKeys].toSorted();
  const conflicts: PathConflict[] = [];

  // Build a set of all prefixes used in the keys
  const prefixes = new Set<string>();
  for (const key of allKeysArray) {
    const parts = key.split(".");
    for (let i = 1; i < parts.length; i++) {
      prefixes.add(parts.slice(0, i).join("."));
    }
  }

  // A conflict exists when a leaf key is also a prefix
  for (const key of allKeysArray) {
    if (prefixes.has(key)) {
      // Find one example of a key that extends this prefix
      const extending = allKeysArray.find((k) => k.startsWith(key + "."));
      if (extending) {
        conflicts.push({ leaf: key, branch: extending });
      }
    }
  }

  return conflicts;
}

interface LocaleComparison {
  locale: string;
  totalKeys: number;
  missingKeys: string[];
  staleKeys: string[];
  coverage: number; // 0-100
}

function compareToEnglish(enKeys: Set<string>, other: LocaleData): LocaleComparison {
  const missingKeys: string[] = [];
  const staleKeys: string[] = [];

  for (const key of enKeys) {
    if (!other.allKeys.has(key)) {
      missingKeys.push(key);
    }
  }

  for (const key of other.allKeys) {
    if (!enKeys.has(key)) {
      staleKeys.push(key);
    }
  }

  const coverage = enKeys.size > 0 ? ((enKeys.size - missingKeys.length) / enKeys.size) * 100 : 100;

  return {
    locale: other.locale,
    totalKeys: other.allKeys.size,
    missingKeys: missingKeys.toSorted(),
    staleKeys: staleKeys.toSorted(),
    coverage,
  };
}

// ---------------------------------------------------------------------------
// CLI & Git Base Resolution
// ---------------------------------------------------------------------------

interface CliOptions {
  ciMode: boolean;
  baseRef: string | null;
  skipWebDiff: boolean;
}

function parseCliArgs(argv: string[]): CliOptions {
  let ciMode = false;
  let baseRef: string | null = process.env.I18N_BASE_REF?.trim() || null;
  let skipWebDiff = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === "--ci") {
      ciMode = true;
    } else if (arg === "--no-web-diff") {
      skipWebDiff = true;
    } else if (arg === "--base" && argv[i + 1]) {
      baseRef = argv[++i]!;
    } else if (arg.startsWith("--base=")) {
      baseRef = arg.slice("--base=".length);
    }
  }

  return { ciMode, baseRef, skipWebDiff };
}

function resolveMergeBase(explicitBaseRef: string | null): { mergeBase: string | null; label: string | null } {
  const candidates = explicitBaseRef ? [explicitBaseRef] : ["origin/preview", "preview"];

  for (const ref of candidates) {
    if (ref === "HEAD") {
      try {
        const headSha = execFileSync("git", ["rev-parse", "HEAD"], {
          cwd: REPO_ROOT,
          encoding: "utf-8",
          stdio: ["ignore", "pipe", "pipe"],
        }).trim();
        return { mergeBase: headSha, label: "HEAD" };
      } catch {
        continue;
      }
    }

    try {
      const mergeBase = execFileSync("git", ["merge-base", ref, "HEAD"], {
        cwd: REPO_ROOT,
        encoding: "utf-8",
        stdio: ["ignore", "pipe", "pipe"],
      }).trim();
      if (mergeBase) {
        return { mergeBase, label: `${ref} (${mergeBase.slice(0, 9)})` };
      }
    } catch {
      // Try next candidate
    }
  }

  return { mergeBase: null, label: null };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main() {
  const { ciMode, baseRef, skipWebDiff } = parseCliArgs(process.argv.slice(2));

  // Discover all locale directories
  const localeDirs = listLocales();

  if (!localeDirs.includes("en")) {
    console.error("ERROR: English locale (en) not found in", LOCALES_DIR);
    process.exit(1);
  }

  // Load all locales
  const localeDataMap = new Map<string, LocaleData>();
  for (const locale of localeDirs) {
    localeDataMap.set(locale, loadLocale(locale));
  }

  const enData = localeDataMap.get("en")!;

  // Run existing key / collision / path conflict checks (strict, never relaxed)
  const collisions = findCollisions(enData);
  const pathConflicts = findPathConflicts(enData);

  const comparisons: LocaleComparison[] = [];
  for (const locale of localeDirs) {
    if (locale === "en") continue;
    comparisons.push(compareToEnglish(enData.allKeys, localeDataMap.get(locale)!));
  }

  // Resolve merge-base for incremental baseline differentiation
  const { mergeBase, label: baseLabel } = resolveMergeBase(baseRef);

  // Run zh-CN blank value, placeholder, and ICU checks
  const zhData = localeDataMap.get("zh-CN");
  let zhNewIssues: ReturnType<typeof checkZhCnValues> = [];
  let zhHistoricalIssues: ReturnType<typeof checkZhCnValues> = [];
  let baselineLoaded = false;

  if (zhData) {
    const currentZhIssues = checkZhCnValues(enData.allValues, zhData.allValues, zhData.keyToNamespace);
    let baselineZhIssues: ReturnType<typeof checkZhCnValues> | null = null;

    if (mergeBase) {
      const baseEn = loadLocaleFromGit(mergeBase, "en");
      const baseZh = loadLocaleFromGit(mergeBase, "zh-CN");
      if (baseEn && baseZh) {
        baselineLoaded = true;
        baselineZhIssues = checkZhCnValues(baseEn.allValues, baseZh.allValues, baseZh.keyToNamespace);
      }
    }

    const classified = classifyZhCnIssues(currentZhIssues, baselineZhIssues);
    zhNewIssues = classified.newIssues;
    zhHistoricalIssues = classified.historicalIssues;
  }

  // Run incremental apps/web hardcoded English check against merge-base
  let webDiffResult: ReturnType<typeof runWebDiffCheck> | null = null;
  let webDiffSkipReason: string | null = null;

  if (skipWebDiff) {
    webDiffSkipReason = "Skipped via --no-web-diff";
  } else if (!mergeBase) {
    webDiffSkipReason = "Skipped: unable to resolve git merge-base";
  } else {
    try {
      webDiffResult = runWebDiffCheck(mergeBase, REPO_ROOT);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      webDiffSkipReason = `Skipped: git diff failed (${msg})`;
    }
  }

  // -------------------------------------------------------------------------
  // Print report
  // -------------------------------------------------------------------------

  let hasFailure = false;

  console.log("\n=== Sync Check Results ===\n");
  console.log(`  en:    ${fmt(enData.allKeys.size)} keys (source)`);
  if (baseLabel) {
    console.log(`  base:  ${baseLabel}${baselineLoaded ? "" : " (locale snapshot unavailable)"}`);
  } else {
    console.log("  base:  none (full check without merge-base baseline)");
  }
  console.log();

  for (const comp of comparisons) {
    const status = comp.missingKeys.length === 0 ? "✓" : "✗";
    const missingStr = comp.missingKeys.length > 0 ? ` — ${fmt(comp.missingKeys.length)} missing` : "";
    const staleStr = comp.staleKeys.length > 0 ? `, ${fmt(comp.staleKeys.length)} stale` : "";
    console.log(
      `  ${status} ${comp.locale.padEnd(10)} ${fmt(comp.totalKeys)} keys (${comp.coverage.toFixed(1)}%)${missingStr}${staleStr}`
    );
    if (comp.missingKeys.length > 0) {
      hasFailure = true;
    }
  }

  // Cross-namespace collisions
  if (collisions.length > 0) {
    hasFailure = true;
    console.log("\nCROSS-NAMESPACE COLLISIONS:");
    for (const c of collisions) {
      console.log(`  ✗ "${c.key}" exists in: ${c.files.join(", ")}`);
    }
  }

  // Path conflicts
  if (pathConflicts.length > 0) {
    hasFailure = true;
    console.log("\nPATH CONFLICTS:");
    for (const pc of pathConflicts) {
      console.log(`  ✗ "${pc.leaf}" is a leaf but "${pc.branch}" extends it`);
    }
  }

  // Missing keys detail
  const withMissing = comparisons.filter((c) => c.missingKeys.length > 0);
  if (withMissing.length > 0) {
    console.log("\n--- Missing Keys Detail ---\n");
    for (const comp of withMissing) {
      console.log(`${comp.locale} (${fmt(comp.missingKeys.length)} missing):`);
      const show = comp.missingKeys.slice(0, 20);
      for (const key of show) {
        console.log(`  - ${key}`);
      }
      if (comp.missingKeys.length > 20) {
        console.log(`  ... and ${fmt(comp.missingKeys.length - 20)} more`);
      }
      console.log();
    }
  }

  // Stale keys detail
  const withStale = comparisons.filter((c) => c.staleKeys.length > 0);
  if (withStale.length > 0) {
    console.log("--- Stale Keys Detail ---\n");
    for (const comp of withStale) {
      console.log(`${comp.locale} (${fmt(comp.staleKeys.length)} stale):`);
      const show = comp.staleKeys.slice(0, 20);
      for (const key of show) {
        console.log(`  - ${key}`);
      }
      if (comp.staleKeys.length > 20) {
        console.log(`  ... and ${fmt(comp.staleKeys.length - 20)} more`);
      }
      console.log();
    }
  }

  // zh-CN quality checks (blank values, placeholders, ICU syntax)
  console.log("\n=== zh-CN Value & Placeholder Check ===\n");
  if (zhNewIssues.length > 0) {
    hasFailure = true;
    console.log(`  ✗ ${fmt(zhNewIssues.length)} new regression(s) in zh-CN:`);
    for (const issue of zhNewIssues) {
      const loc = issue.file ? `[${issue.file}] ` : "";
      console.log(`    - ${loc}${issue.key} (${issue.kind}): ${issue.message}`);
      console.log(`      en:    ${JSON.stringify(issue.enValue)}`);
      console.log(`      zh-CN: ${JSON.stringify(issue.zhValue)}`);
    }
  } else {
    console.log("  ✓ 0 new blank-value, placeholder, or ICU syntax regressions in zh-CN.");
  }

  if (zhHistoricalIssues.length > 0) {
    console.log(`\n  ℹ ${fmt(zhHistoricalIssues.length)} pre-existing historical issue(s) in zh-CN (non-blocking):`);
    for (const issue of zhHistoricalIssues) {
      const loc = issue.file ? `[${issue.file}] ` : "";
      console.log(`    - ${loc}${issue.key} (${issue.kind}): ${issue.message}`);
    }
  }

  // apps/web incremental hardcoded English check
  console.log("\n=== Web Diff Hardcoded English Check (apps/web) ===\n");
  if (webDiffSkipReason) {
    console.log(`  ℹ ${webDiffSkipReason}`);
  } else if (webDiffResult) {
    console.log(`  Scanned ${fmt(webDiffResult.scannedFiles)} changed file(s) under apps/web.`);
    if (webDiffResult.highConfidence.length > 0) {
      hasFailure = true;
      console.log(`  ✗ ${fmt(webDiffResult.highConfidence.length)} high-confidence hardcoded English finding(s):`);
      for (const f of webDiffResult.highConfidence) {
        console.log(`    - ${f.file}:${f.line} [${f.rule}] "${f.text}"`);
      }
    } else {
      console.log("  ✓ 0 high-confidence hardcoded English findings in apps/web diff.");
    }

    if (webDiffResult.lowConfidence.length > 0) {
      console.log(`\n  ⚠ ${fmt(webDiffResult.lowConfidence.length)} low-confidence warning(s) (non-blocking):`);
      for (const f of webDiffResult.lowConfidence) {
        console.log(`    - ${f.file}:${f.line} [${f.rule}] "${f.text}"`);
      }
    }
  }

  // CI exit code
  if (ciMode && hasFailure) {
    console.log(
      "\nCI mode: exiting with code 1 due to missing keys, collisions, path conflicts, or new i18n regressions."
    );
    process.exit(1);
  }

  if (!hasFailure) {
    console.log("\nAll locales are in sync with English. No blocking i18n issues found.");
  }
}

try {
  main();
} catch (err) {
  console.error("Sync check failed:", err);
  process.exit(1);
}
