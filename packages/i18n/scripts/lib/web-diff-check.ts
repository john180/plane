/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { execFileSync } from "node:child_process";
import { ALLOWED_BRAND_AND_TECH_TERMS } from "./zh-cn-checks.js";

export type WebDiffConfidence = "high" | "low";

export interface WebDiffFinding {
  file: string;
  line: number;
  confidence: WebDiffConfidence;
  rule: string;
  text: string;
  sourceLine: string;
}

export interface WebDiffResult {
  scannedFiles: number;
  highConfidence: WebDiffFinding[];
  lowConfidence: WebDiffFinding[];
}

const SCANNABLE_FILE_RE = /^apps\/web\/.*\.(?:tsx|jsx|ts|js)$/;
const IGNORED_FILE_RE =
  /(?:^|\/)(?:__tests__|__mocks__|test|tests|stories)\/|\.(?:test|spec|stories|d)\.(?:tsx|jsx|ts|js)$/;

const HAS_CJK_RE = /[\u4e00-\u9fff\u3400-\u4dbf]/;
const COMMENT_LINE_RE = /^\s*(?:\/\/|\/\*|\*|\{\/\*)/;
const IMPORT_EXPORT_RE = /^\s*(?:import|export)\s+/;
const LOG_OR_ERROR_RE =
  /\b(?:console\.(?:log|warn|error|info|debug|trace)|logger\.\w+|throw\s+new\s+\w*Error|new\s+(?:Type|Range|Syntax)?Error|assert)\s*\(/;
const IGNORE_DIRECTIVE_RE = /i18n-ignore/;

/** Common English words / contractions indicating user-visible prose rather than code tokens. */
const ENGLISH_WORD_RE = /\b[A-Za-z][a-z]{1,}(?:'[a-z]+)?\b/g;

/** Known brand names, technical acronyms, CSS/HTML tokens that should never be flagged. */
const EXTRA_WEB_ALLOWED_TERMS = new Set<string>([
  "Plane",
  "Next.js",
  "React",
  "TypeScript",
  "JavaScript",
  "Tailwind",
  "HTTP",
  "HTTPS",
  "REST",
  "GraphQL",
  "UUID",
  "CORS",
  "CSRF",
  "JWT",
  "OK",
  "N/A",
  "TBD",
  "UTC",
  "ISO",
  "PNG",
  "JPG",
  "JPEG",
  "SVG",
  "GIF",
  "WebP",
  "MP4",
  "PDF",
  "CSV",
  "JSON",
  "YAML",
  "XML",
  "ZIP",
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
  "Ctrl",
  "Cmd",
  "Alt",
  "Shift",
  "Enter",
  "Esc",
  "Tab",
]);

/** Common single-word UI labels that warrant a low-confidence warning if hardcoded in JSX. */
const COMMON_UI_SINGLE_WORDS = new Set<string>([
  "Save",
  "Cancel",
  "Submit",
  "Delete",
  "Remove",
  "Create",
  "Update",
  "Edit",
  "Close",
  "Confirm",
  "Continue",
  "Back",
  "Next",
  "Previous",
  "Loading",
  "Error",
  "Warning",
  "Success",
  "Retry",
  "Search",
  "Filter",
  "Settings",
  "Profile",
  "Account",
  "Password",
  "Email",
  "Username",
  "Login",
  "Logout",
  "Signup",
  "Overview",
  "Details",
  "Description",
  "Status",
  "Priority",
  "Members",
  "Workspace",
  "Project",
  "Projects",
  "Notifications",
  "Preferences",
]);

function isAllowedBrandOrCodeText(raw: string): boolean {
  const text = raw.trim();
  if (!text) return true;
  if (HAS_CJK_RE.test(text)) return true;
  if (ALLOWED_BRAND_AND_TECH_TERMS.has(text) || EXTRA_WEB_ALLOWED_TERMS.has(text)) return true;

  // URLs, paths, emails, MIME types, CSS classes, snake_case / kebab-case / dot.case i18n keys
  if (/^(?:https?:\/\/|mailto:|tel:|\/|\.\/|\.\.\/)/i.test(text)) return true;
  if (/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(text)) return true;
  if (/^[a-z0-9]+(?:[._-][a-z0-9]+)+$/i.test(text)) return true; // i18n key, kebab-case, snake_case
  if (/^[A-Z0-9_]+$/.test(text)) return true; // CONSTANT_CASE or acronym
  if (/^[a-z][a-zA-Z0-9]*$/.test(text)) return true; // camelCase identifier or single lowercase token
  if (/^[\d\s.,:%+-]+$/.test(text)) return true; // numbers/punctuation only

  // Strip template expressions like ${...} or {foo} and re-check remaining static text
  const withoutExpr = text.replace(/\$\{[^}]*\}|\{[^}]*\}/g, " ").trim();
  if (!withoutExpr) return true;

  // If every remaining word is a known brand/tech term, ignore
  const tokens = withoutExpr.split(/\s+/).filter(Boolean);
  if (
    tokens.length > 0 &&
    tokens.every((tok) => {
      const cleaned = tok.replace(/^[("'[]+|[)"'.,!?:;\]]+$/g, "");
      return (
        !cleaned ||
        ALLOWED_BRAND_AND_TECH_TERMS.has(cleaned) ||
        EXTRA_WEB_ALLOWED_TERMS.has(cleaned) ||
        /^[A-Z0-9_]+$/.test(cleaned)
      );
    })
  ) {
    return true;
  }

  return false;
}

function countEnglishWords(text: string): number {
  const withoutExpr = text.replace(/\$\{[^}]*\}|\{[^}]*\}/g, " ");
  const matches = withoutExpr.match(ENGLISH_WORD_RE);
  return matches ? matches.length : 0;
}

const VISIBLE_JSX_ATTR_RE =
  /\b(placeholder|title|aria-label|alt|label|description|tooltip|tooltipContent|emptyState|helperText|errorMessage)\s*=\s*(?:"([^"\\]*(?:\\.[^"\\]*)*)"|'([^'\\]*(?:\\.[^'\\]*)*)')/g;

const TOAST_CALL_RE = /\b(?:setToast|toast\.(?:error|success|info|warning)|window\.(?:alert|confirm))\s*\(/;
const TOAST_STRING_ARG_RE =
  /\b(?:toast\.(?:error|success|info|warning)|window\.(?:alert|confirm))\s*\(\s*(?:"([^"\\]*(?:\\.[^"\\]*)*)"|'([^'\\]*(?:\\.[^'\\]*)*)')/g;
const TOAST_PROP_RE = /\b(?:title|message)\s*:\s*(?:"([^"\\]*(?:\\.[^"\\]*)*)"|'([^'\\]*(?:\\.[^'\\]*)*)')/g;

const JSX_INLINE_TEXT_RE = /<([A-Za-z][A-Za-z0-9._-]*)[^>]*>([^<{][^<]*?)<\/\1>/g;

/**
 * Inspects a single newly-added source line from an `apps/web` file for hardcoded user-visible English.
 */
export function inspectAddedWebLine(file: string, lineNumber: number, line: string): WebDiffFinding[] {
  const findings: WebDiffFinding[] = [];
  const trimmed = line.trim();

  if (!trimmed) return findings;
  if (IGNORE_DIRECTIVE_RE.test(trimmed)) return findings;
  if (COMMENT_LINE_RE.test(trimmed)) return findings;
  if (IMPORT_EXPORT_RE.test(trimmed)) return findings;
  if (LOG_OR_ERROR_RE.test(trimmed)) return findings;

  // Skip lines that are clearly translated via t(...) when no separate raw JSX/attr literal exists
  const isTsxOrJsx = file.endsWith(".tsx") || file.endsWith(".jsx");

  // 1. User-visible JSX attributes (placeholder, aria-label, title, alt, label, etc.)
  if (isTsxOrJsx) {
    for (const match of line.matchAll(VISIBLE_JSX_ATTR_RE)) {
      const attrName = match[1]!;
      const value = (match[2] ?? match[3] ?? "").trim();
      if (!value || isAllowedBrandOrCodeText(value)) continue;

      const wordCount = countEnglishWords(value);
      if (wordCount >= 2) {
        findings.push({
          file,
          line: lineNumber,
          confidence: "high",
          rule: `jsx-attr:${attrName}`,
          text: value,
          sourceLine: trimmed,
        });
      } else if (wordCount === 1 && COMMON_UI_SINGLE_WORDS.has(value.replace(/[.:!?]+$/, ""))) {
        findings.push({
          file,
          line: lineNumber,
          confidence: "low",
          rule: `jsx-attr:${attrName}`,
          text: value,
          sourceLine: trimmed,
        });
      }
    }

    // 2. Inline JSX text: <Tag ...>Hardcoded English</Tag>
    for (const match of line.matchAll(JSX_INLINE_TEXT_RE)) {
      const tagName = match[1]!;
      if (tagName === "code" || tagName === "pre" || tagName === "script" || tagName === "style") continue;
      const rawText = (match[2] ?? "").trim();
      if (!rawText || isAllowedBrandOrCodeText(rawText)) continue;

      const wordCount = countEnglishWords(rawText);
      if (wordCount >= 2) {
        findings.push({
          file,
          line: lineNumber,
          confidence: "high",
          rule: `jsx-text:<${tagName}>`,
          text: rawText,
          sourceLine: trimmed,
        });
      } else if (wordCount === 1 && COMMON_UI_SINGLE_WORDS.has(rawText.replace(/[.:!?]+$/, ""))) {
        findings.push({
          file,
          line: lineNumber,
          confidence: "low",
          rule: `jsx-text:<${tagName}>`,
          text: rawText,
          sourceLine: trimmed,
        });
      }
    }

    // 3. Standalone JSX text line (no tags, no JS operators/assignments/braces, starts with uppercase English)
    const looksLikeCode =
      /[=;{}`()[\]<>]/.test(trimmed) ||
      /^(?:return|const|let|var|if|else|for|while|switch|case|default|break|continue|type|interface|function|class|async|await)\b/.test(
        trimmed
      ) ||
      /:\s*$/.test(trimmed);
    if (!looksLikeCode && /^[A-Z]/.test(trimmed) && !isAllowedBrandOrCodeText(trimmed)) {
      const wordCount = countEnglishWords(trimmed);
      if (wordCount >= 2) {
        findings.push({
          file,
          line: lineNumber,
          confidence: "high",
          rule: "jsx-text:standalone",
          text: trimmed,
          sourceLine: trimmed,
        });
      } else if (wordCount === 1 && COMMON_UI_SINGLE_WORDS.has(trimmed.replace(/[.:!?]+$/, ""))) {
        findings.push({
          file,
          line: lineNumber,
          confidence: "low",
          rule: "jsx-text:standalone",
          text: trimmed,
          sourceLine: trimmed,
        });
      }
    }
  }

  // 4. Toast / alert / confirm calls with hardcoded English literals
  if (TOAST_CALL_RE.test(line)) {
    for (const match of line.matchAll(TOAST_STRING_ARG_RE)) {
      const value = (match[1] ?? match[2] ?? "").trim();
      if (!value || isAllowedBrandOrCodeText(value)) continue;
      if (countEnglishWords(value) >= 2) {
        findings.push({
          file,
          line: lineNumber,
          confidence: "high",
          rule: "toast-or-alert",
          text: value,
          sourceLine: trimmed,
        });
      }
    }
    for (const match of line.matchAll(TOAST_PROP_RE)) {
      const value = (match[1] ?? match[2] ?? "").trim();
      if (!value || isAllowedBrandOrCodeText(value)) continue;
      if (countEnglishWords(value) >= 2) {
        findings.push({
          file,
          line: lineNumber,
          confidence: "high",
          rule: "toast-prop",
          text: value,
          sourceLine: trimmed,
        });
      }
    }
  } else if (isTsxOrJsx) {
    // Low-confidence check for object literal title/message in TSX outside explicit toast calls
    for (const match of line.matchAll(TOAST_PROP_RE)) {
      const value = (match[1] ?? match[2] ?? "").trim();
      if (!value || isAllowedBrandOrCodeText(value)) continue;
      if (countEnglishWords(value) >= 3) {
        findings.push({
          file,
          line: lineNumber,
          confidence: "low",
          rule: "object-prop",
          text: value,
          sourceLine: trimmed,
        });
      }
    }
  }

  return findings;
}

/**
 * Parses a unified diff string (`git diff -U0`) and scans only newly added lines in `apps/web/**`.
 */
export function scanUnifiedDiff(diffText: string): WebDiffResult {
  const highConfidence: WebDiffFinding[] = [];
  const lowConfidence: WebDiffFinding[] = [];
  const scannedFiles = new Set<string>();

  let currentFile: string | null = null;
  let currentLine = 0;
  let inScannableFile = false;

  for (const rawLine of diffText.split("\n")) {
    if (rawLine.startsWith("+++ b/")) {
      currentFile = rawLine.slice("+++ b/".length).trim();
      inScannableFile = SCANNABLE_FILE_RE.test(currentFile) && !IGNORED_FILE_RE.test(currentFile);
      if (inScannableFile) {
        scannedFiles.add(currentFile);
      }
      continue;
    }

    if (rawLine.startsWith("+++ /dev/null")) {
      currentFile = null;
      inScannableFile = false;
      continue;
    }

    if (rawLine.startsWith("@@ ")) {
      const match = rawLine.match(/\+(\d+)(?:,\d+)?/);
      currentLine = match ? Number.parseInt(match[1]!, 10) : 0;
      continue;
    }

    if (!inScannableFile || !currentFile) continue;

    if (rawLine.startsWith("+") && !rawLine.startsWith("+++")) {
      const addedContent = rawLine.slice(1);
      const findings = inspectAddedWebLine(currentFile, currentLine, addedContent);
      for (const finding of findings) {
        if (finding.confidence === "high") {
          highConfidence.push(finding);
        } else {
          lowConfidence.push(finding);
        }
      }
      currentLine++;
    } else if (!rawLine.startsWith("-") && !rawLine.startsWith("\\")) {
      currentLine++;
    }
  }

  return {
    scannedFiles: scannedFiles.size,
    highConfidence,
    lowConfidence,
  };
}

/**
 * Runs `git diff` against a base commit for `apps/web` (including working tree changes) and scans added lines.
 */
export function runWebDiffCheck(baseRef: string, cwd: string): WebDiffResult {
  const diffOutput = execFileSync("git", ["diff", "--unified=0", "--no-color", baseRef, "--", "apps/web"], {
    cwd,
    encoding: "utf-8",
    maxBuffer: 20 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });

  return scanUnifiedDiff(diffOutput);
}
