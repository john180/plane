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
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { LocaleData } from "./lib/locale-io.js";
import { LOCALES_DIR, REPO_ROOT, listLocales, loadLocale, loadLocaleFromGit } from "./lib/locale-io.js";
import type { WebDiffResult } from "./lib/web-diff-check.js";
import { runWebDiffCheck } from "./lib/web-diff-check.js";
import { checkZhCnValues, classifyZhCnIssues } from "./lib/zh-cn-checks.js";

// ---------------------------------------------------------------------------
// Constants & Helpers
// ---------------------------------------------------------------------------

export const REQUIRED_LOCALES = ["en", "zh-CN"] as const;
const ALLOWED_LOCALES = new Set<string>(REQUIRED_LOCALES);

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

export interface CliOptions {
  ciMode: boolean;
  baseRef: string | null;
  skipWebDiff: boolean;
}

export function parseCliArgs(argv: string[], env: NodeJS.ProcessEnv = process.env): CliOptions {
  let ciMode = false;
  let baseRef: string | null = env.I18N_BASE_REF?.trim() || null;
  let skipWebDiff = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === "--ci") {
      ciMode = true;
    } else if (arg === "--no-web-diff") {
      skipWebDiff = true;
    } else if (arg === "--base") {
      const next = argv[i + 1];
      if (!next || next.startsWith("-") || next.trim() === "") {
        throw new Error('Missing or empty value for "--base" option.');
      }
      baseRef = next.trim();
      i++;
    } else if (arg.startsWith("--base=")) {
      const value = arg.slice("--base=".length).trim();
      if (!value) {
        throw new Error('Empty value for "--base=" option.');
      }
      baseRef = value;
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

export interface SyncCheckDeps {
  localesDir: string;
  repoRoot: string;
  listLocales: () => string[];
  loadLocale: (locale: string) => LocaleData;
  resolveMergeBase: (explicitBaseRef: string | null) => { mergeBase: string | null; label: string | null };
  loadLocaleFromGit: (ref: string, locale: string, cwd?: string) => LocaleData | null;
  runWebDiffCheck: (baseRef: string, cwd: string) => WebDiffResult;
  log: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
}

export interface SyncCheckRunResult {
  exitCode: number;
  fatalErrors: string[];
  hasFailure: boolean;
}

const DEFAULT_DEPS: SyncCheckDeps = {
  localesDir: LOCALES_DIR,
  repoRoot: REPO_ROOT,
  listLocales,
  loadLocale,
  resolveMergeBase,
  loadLocaleFromGit,
  runWebDiffCheck,
  log: (...args) => console.log(...args),
  error: (...args) => console.error(...args),
};

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

export function runSyncCheck(options: CliOptions, overrides: Partial<SyncCheckDeps> = {}): SyncCheckRunResult {
  const deps: SyncCheckDeps = { ...DEFAULT_DEPS, ...overrides };
  const { ciMode, baseRef, skipWebDiff } = options;
  const explicitBase = baseRef !== null;
  const fatalErrors: string[] = [];

  // Discover all locale directories
  const localeDirs = deps.listLocales();
  const missingRequiredLocales = REQUIRED_LOCALES.filter((locale) => !localeDirs.includes(locale));
  const unsupportedLocales = localeDirs.filter((locale) => !ALLOWED_LOCALES.has(locale));

  if (!localeDirs.includes("en")) {
    const msg = `ERROR: Required locale(s) missing in ${deps.localesDir}: ${missingRequiredLocales.join(", ")}`;
    deps.error(msg);
    return { exitCode: 1, fatalErrors: [msg], hasFailure: true };
  }

  // Load all locales
  const localeDataMap = new Map<string, LocaleData>();
  for (const locale of localeDirs) {
    localeDataMap.set(locale, deps.loadLocale(locale));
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
  const { mergeBase, label: baseLabel } = deps.resolveMergeBase(baseRef);
  if (explicitBase && !mergeBase) {
    fatalErrors.push(
      `ERROR: Failed to resolve git merge-base for explicit --base "${baseRef}". Ensure the ref exists and git history is fetched.`
    );
  }

  // Run zh-CN blank value, non-string, placeholder, and ICU checks
  const zhData = localeDataMap.get("zh-CN");
  let zhNewIssues: ReturnType<typeof checkZhCnValues> = [];
  let zhHistoricalIssues: ReturnType<typeof checkZhCnValues> = [];
  let baselineLoaded = false;

  if (!zhData) {
    if (ciMode || explicitBase) {
      fatalErrors.push(`ERROR: Simplified Chinese locale (zh-CN) directory not found in ${deps.localesDir}`);
    }
  } else {
    const currentZhIssues = checkZhCnValues(enData.allValues, zhData.allValues, zhData.keyToNamespace);
    let baselineZhIssues: ReturnType<typeof checkZhCnValues> | null = null;

    if (mergeBase) {
      const baseEn = deps.loadLocaleFromGit(mergeBase, "en", deps.repoRoot);
      const baseZh = deps.loadLocaleFromGit(mergeBase, "zh-CN", deps.repoRoot);
      if (baseEn && baseZh) {
        baselineLoaded = true;
        baselineZhIssues = checkZhCnValues(baseEn.allValues, baseZh.allValues, baseZh.keyToNamespace);
      } else if (explicitBase) {
        const missingLocales: string[] = [];
        if (!baseEn) missingLocales.push("en");
        if (!baseZh) missingLocales.push("zh-CN");
        fatalErrors.push(
          `ERROR: Baseline locale snapshot unavailable (${missingLocales.join(", ")}) at "${baseLabel ?? mergeBase}" for explicit --base "${baseRef}".`
        );
      }
    }

    const classified = classifyZhCnIssues(currentZhIssues, baselineZhIssues);
    zhNewIssues = classified.newIssues;
    zhHistoricalIssues = classified.historicalIssues;
  }

  // Run incremental apps/web hardcoded English check against merge-base
  let webDiffResult: WebDiffResult | null = null;
  let webDiffSkipReason: string | null = null;

  if (skipWebDiff) {
    webDiffSkipReason = "Skipped via --no-web-diff";
  } else if (!mergeBase) {
    webDiffSkipReason = "Skipped: unable to resolve git merge-base";
  } else {
    try {
      webDiffResult = deps.runWebDiffCheck(mergeBase, deps.repoRoot);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (explicitBase) {
        fatalErrors.push(
          `ERROR: git diff failed for apps/web against "${baseLabel ?? mergeBase}" (explicit --base "${baseRef}"): ${msg}`
        );
      } else {
        webDiffSkipReason = `Skipped: git diff failed (${msg})`;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Print report
  // -------------------------------------------------------------------------

  let hasFailure = false;

  deps.log("\n=== Sync Check Results ===\n");
  deps.log(`  en:    ${fmt(enData.allKeys.size)} keys (source)`);
  if (baseLabel) {
    deps.log(`  base:  ${baseLabel}${baselineLoaded ? "" : " (locale snapshot unavailable)"}`);
  } else {
    deps.log("  base:  none (full check without merge-base baseline)");
  }
  deps.log();

  for (const comp of comparisons) {
    const status = comp.missingKeys.length === 0 ? "✓" : "✗";
    const missingStr = comp.missingKeys.length > 0 ? ` — ${fmt(comp.missingKeys.length)} missing` : "";
    const staleStr = comp.staleKeys.length > 0 ? `, ${fmt(comp.staleKeys.length)} stale` : "";
    deps.log(
      `  ${status} ${comp.locale.padEnd(10)} ${fmt(comp.totalKeys)} keys (${comp.coverage.toFixed(1)}%)${missingStr}${staleStr}`
    );
    if (comp.missingKeys.length > 0) {
      hasFailure = true;
    }
  }

  // Unsupported locales check (strict bilingual policy: only en and zh-CN)
  if (unsupportedLocales.length > 0) {
    hasFailure = true;
    deps.log("\nUNSUPPORTED LOCALES:");
    deps.log(
      `  ✗ Product UI localization only supports ${REQUIRED_LOCALES.join(" and ")}. Remove unsupported locale directory(ies): ${unsupportedLocales.join(", ")}`
    );
  }

  // Cross-namespace collisions
  if (collisions.length > 0) {
    hasFailure = true;
    deps.log("\nCROSS-NAMESPACE COLLISIONS:");
    for (const c of collisions) {
      deps.log(`  ✗ "${c.key}" exists in: ${c.files.join(", ")}`);
    }
  }

  // Path conflicts
  if (pathConflicts.length > 0) {
    hasFailure = true;
    deps.log("\nPATH CONFLICTS:");
    for (const pc of pathConflicts) {
      deps.log(`  ✗ "${pc.leaf}" is a leaf but "${pc.branch}" extends it`);
    }
  }

  // Missing keys detail
  const withMissing = comparisons.filter((c) => c.missingKeys.length > 0);
  if (withMissing.length > 0) {
    deps.log("\n--- Missing Keys Detail ---\n");
    for (const comp of withMissing) {
      deps.log(`${comp.locale} (${fmt(comp.missingKeys.length)} missing):`);
      const show = comp.missingKeys.slice(0, 20);
      for (const key of show) {
        deps.log(`  - ${key}`);
      }
      if (comp.missingKeys.length > 20) {
        deps.log(`  ... and ${fmt(comp.missingKeys.length - 20)} more`);
      }
      deps.log();
    }
  }

  // Stale keys detail
  const withStale = comparisons.filter((c) => c.staleKeys.length > 0);
  if (withStale.length > 0) {
    deps.log("--- Stale Keys Detail ---\n");
    for (const comp of withStale) {
      deps.log(`${comp.locale} (${fmt(comp.staleKeys.length)} stale):`);
      const show = comp.staleKeys.slice(0, 20);
      for (const key of show) {
        deps.log(`  - ${key}`);
      }
      if (comp.staleKeys.length > 20) {
        deps.log(`  ... and ${fmt(comp.staleKeys.length - 20)} more`);
      }
      deps.log();
    }
  }

  // zh-CN quality checks (blank values, non-string values, placeholders, ICU syntax)
  deps.log("\n=== zh-CN Value & Placeholder Check ===\n");
  if (!zhData) {
    hasFailure = true;
    deps.log(`  ✗ Simplified Chinese locale (zh-CN) directory not found in ${deps.localesDir}`);
  } else if (zhNewIssues.length > 0) {
    hasFailure = true;
    deps.log(`  ✗ ${fmt(zhNewIssues.length)} new regression(s) in zh-CN:`);
    for (const issue of zhNewIssues) {
      const loc = issue.file ? `[${issue.file}] ` : "";
      deps.log(`    - ${loc}${issue.key} (${issue.kind}): ${issue.message}`);
      deps.log(`      en:    ${JSON.stringify(issue.enValue)}`);
      deps.log(`      zh-CN: ${JSON.stringify(issue.zhValue)}`);
    }
  } else {
    deps.log("  ✓ 0 new blank-value, non-string, placeholder, or ICU syntax regressions in zh-CN.");
  }

  if (zhHistoricalIssues.length > 0) {
    deps.log(`\n  ℹ ${fmt(zhHistoricalIssues.length)} pre-existing historical issue(s) in zh-CN (non-blocking):`);
    for (const issue of zhHistoricalIssues) {
      const loc = issue.file ? `[${issue.file}] ` : "";
      deps.log(`    - ${loc}${issue.key} (${issue.kind}): ${issue.message}`);
    }
  }

  // apps/web incremental hardcoded English check
  deps.log("\n=== Web Diff Hardcoded English Check (apps/web) ===\n");
  if (webDiffSkipReason) {
    deps.log(`  ℹ ${webDiffSkipReason}`);
  } else if (webDiffResult) {
    deps.log(`  Scanned ${fmt(webDiffResult.scannedFiles)} changed file(s) under apps/web.`);
    if (webDiffResult.highConfidence.length > 0) {
      hasFailure = true;
      deps.log(`  ✗ ${fmt(webDiffResult.highConfidence.length)} high-confidence hardcoded English finding(s):`);
      for (const f of webDiffResult.highConfidence) {
        deps.log(`    - ${f.file}:${f.line} [${f.rule}] "${f.text}"`);
      }
    } else {
      deps.log("  ✓ 0 high-confidence hardcoded English findings in apps/web diff.");
    }

    if (webDiffResult.lowConfidence.length > 0) {
      deps.log(`\n  ⚠ ${fmt(webDiffResult.lowConfidence.length)} low-confidence warning(s) (non-blocking):`);
      for (const f of webDiffResult.lowConfidence) {
        deps.log(`    - ${f.file}:${f.line} [${f.rule}] "${f.text}"`);
      }
    }
  }

  // Fatal execution / explicit-base errors (always exit non-zero)
  if (fatalErrors.length > 0) {
    hasFailure = true;
    deps.error("\nFatal sync check error(s):");
    for (const msg of fatalErrors) {
      deps.error(`  ✗ ${msg}`);
    }
    return { exitCode: 1, fatalErrors, hasFailure: true };
  }

  // CI exit code
  if (ciMode && hasFailure) {
    deps.log(
      "\nCI mode: exiting with code 1 due to unsupported/missing locales, missing keys, collisions, path conflicts, or new i18n regressions."
    );
    return { exitCode: 1, fatalErrors, hasFailure: true };
  }

  if (!hasFailure) {
    deps.log("\nAll locales are in sync with English. No blocking i18n issues found.");
  }

  return { exitCode: 0, fatalErrors, hasFailure };
}

const isDirectExecution =
  typeof process.argv[1] === "string" && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  try {
    const options = parseCliArgs(process.argv.slice(2));
    const result = runSyncCheck(options);
    if (result.exitCode !== 0) {
      process.exit(result.exitCode);
    }
  } catch (err) {
    console.error("Sync check failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  }
}
