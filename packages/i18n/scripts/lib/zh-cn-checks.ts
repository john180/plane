/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

export type ZhCnIssueKind = "blank_value" | "placeholder_mismatch" | "icu_syntax_error";

export interface ZhCnIssue {
  key: string;
  file?: string;
  kind: ZhCnIssueKind;
  message: string;
  enValue: string;
  zhValue: string;
}

export interface ParsedPlaceholders {
  /** Normalized placeholder signatures, e.g. "{count}", "{{name}}". */
  placeholders: string[];
  /** ICU syntax errors detected while parsing. */
  errors: string[];
}

export interface ClassifiedZhCnIssues {
  newIssues: ZhCnIssue[];
  historicalIssues: ZhCnIssue[];
}

/**
 * Confirmed brand names, product terms, and technical acronyms that are
 * intentionally identical between English and Simplified Chinese.
 */
export const ALLOWED_BRAND_AND_TECH_TERMS = new Set<string>([
  "Plane",
  "Plane AI",
  "Plane Runner",
  "GitHub",
  "GitHub Enterprise",
  "GitLab",
  "Gitlab",
  "GitLab Enterprise",
  "Gitlab Enterprise",
  "Slack",
  "Sentry",
  "Bitbucket",
  "Bitbucket Data Center",
  "OAuth",
  "OAuth Bridge",
  "Google",
  "Linear",
  "Jira",
  "Notion",
  "IdP",
  "SSO",
  "SAML",
  "OIDC",
  "SMTP",
  "URL",
  "JWKS URL",
  "Webhook URL",
  "Base URL",
  "Webhooks",
  "Webhook",
  "API",
  "CSV",
  "Excel",
  "JSON",
  "PDF",
  "HTML",
  "ID",
  "App ID",
  "Client ID",
  "AM",
  "PM",
  "Cron",
  "Intake",
  "Markdown",
  "UTC",
]);

const URL_OR_EMAIL_OR_DOMAIN_RE =
  /^(?:https?:\/\/\S+|api:\/\/\S+|[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}|(?:[a-z0-9-]+\.)+[a-z]{2,})(?:\s+(?:https?:\/\/\S+))*$/i;

const PLACEHOLDER_ONLY_RE = /^(?:\s*(?:\{\{?[a-zA-Z0-9_.-]+\}?\}|[().,:;!?/\-\s]))+$/;

/** Returns true when a value is allowed to stay identical between en and zh-CN. */
export function isAllowedSameAsEnglish(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed === "") return true;
  if (ALLOWED_BRAND_AND_TECH_TERMS.has(trimmed)) return true;
  if (URL_OR_EMAIL_OR_DOMAIN_RE.test(trimmed)) return true;
  if (PLACEHOLDER_ONLY_RE.test(trimmed)) return true;
  return false;
}

const ICU_BRANCHED_TYPES = new Set(["plural", "select", "selectordinal"]);
const ICU_SIMPLE_TYPES = new Set(["number", "date", "time", "spellout", "ordinal", "duration"]);

/**
 * Recursive-descent parser for i18next `{{var}}` and ICU `{var}` / `{var, type, ...}` placeholders.
 * Validates brace balance, ICU branch structure (including required `other` branch), and extracts
 * parameter names without treating ICU branch text as variable names.
 */
export function parsePlaceholders(input: string): ParsedPlaceholders {
  const placeholders = new Set<string>();
  const errors: string[] = [];

  // Extract double-brace i18next interpolation tokens first so single-brace ICU parsing doesn't confuse them.
  const stripped = input.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_, name: string) => {
    placeholders.add(`{{${name}}}`);
    return "";
  });

  let index = 0;

  function skipWhitespace() {
    while (index < stripped.length && /\s/.test(stripped[index]!)) {
      index++;
    }
  }

  function parseMessage(inBranchedClause: boolean) {
    while (index < stripped.length) {
      const ch = stripped[index]!;

      // ICU apostrophe escaping: '' -> literal ', or '{...}' quoting syntax chars
      if (ch === "'") {
        const next = stripped[index + 1];
        if (next === "'") {
          index += 2;
          continue;
        }
        if (next === "{" || next === "}" || (inBranchedClause && next === "#")) {
          index += 2;
          while (index < stripped.length) {
            if (stripped[index] === "'") {
              if (stripped[index + 1] === "'") {
                index += 2;
                continue;
              }
              index++;
              break;
            }
            index++;
          }
          continue;
        }
        index++;
        continue;
      }

      if (ch === "}") {
        if (inBranchedClause) {
          return;
        }
        errors.push(`Unmatched closing brace "}" at position ${index}`);
        index++;
        continue;
      }

      if (ch === "{") {
        index++; // consume '{'
        parseArgument();
        continue;
      }

      index++;
    }
  }

  function parseArgument() {
    skipWhitespace();
    const nameStart = index;
    while (index < stripped.length && /[^,}\s{]/.test(stripped[index]!)) {
      index++;
    }
    const name = stripped.slice(nameStart, index);
    if (!name) {
      errors.push(`Empty or invalid placeholder at position ${nameStart}`);
    } else if (!/^[a-zA-Z0-9_.-]+$/.test(name)) {
      errors.push(`Invalid placeholder name "${name}" at position ${nameStart}`);
    }

    skipWhitespace();
    if (index >= stripped.length) {
      errors.push(`Unclosed placeholder "${name || "<empty>"}"`);
      return;
    }

    if (stripped[index] === "}") {
      index++; // consume '}'
      if (name) {
        placeholders.add(`{${name}}`);
      }
      return;
    }

    if (stripped[index] !== ",") {
      errors.push(`Expected "," or "}" after placeholder "${name}" at position ${index}`);
      return;
    }

    index++; // consume ','
    skipWhitespace();
    const typeStart = index;
    while (index < stripped.length && /[^,}\s{]/.test(stripped[index]!)) {
      index++;
    }
    const formatType = stripped.slice(typeStart, index);
    if (!formatType) {
      errors.push(`Missing ICU format type for "${name}" at position ${typeStart}`);
      return;
    }

    if (name) {
      placeholders.add(`{${name}}`);
    }

    if (!ICU_BRANCHED_TYPES.has(formatType) && !ICU_SIMPLE_TYPES.has(formatType)) {
      errors.push(`Unknown ICU format type "${formatType}" for "${name}"`);
    }

    skipWhitespace();
    if (index < stripped.length && stripped[index] === "}") {
      if (ICU_BRANCHED_TYPES.has(formatType)) {
        errors.push(`ICU ${formatType} argument "${name}" is missing branch clauses`);
      }
      index++; // consume '}'
      return;
    }

    if (index >= stripped.length || stripped[index] !== ",") {
      errors.push(`Expected "," or "}" after ICU type "${formatType}" for "${name}"`);
      return;
    }

    index++; // consume ','

    if (ICU_BRANCHED_TYPES.has(formatType)) {
      let hasOtherBranch = false;
      let branchCount = 0;

      while (index < stripped.length) {
        skipWhitespace();
        if (stripped[index] === "}") {
          index++; // consume closing '}' of ICU arg
          if (branchCount === 0) {
            errors.push(`ICU ${formatType} argument "${name}" has no branches`);
          } else if (!hasOtherBranch) {
            errors.push(`ICU ${formatType} argument "${name}" is missing required "other" branch`);
          }
          return;
        }

        const selectorStart = index;
        while (index < stripped.length && /[^\s{}]/.test(stripped[index]!)) {
          index++;
        }
        const selector = stripped.slice(selectorStart, index);
        if (!selector) {
          errors.push(`Expected selector in ICU ${formatType} argument "${name}" at position ${selectorStart}`);
          return;
        }

        if (selector.startsWith("offset:")) {
          continue;
        }

        if (selector === "other") {
          hasOtherBranch = true;
        }

        skipWhitespace();
        if (stripped[index] !== "{") {
          errors.push(`Expected "{" after selector "${selector}" in ICU ${formatType} "${name}"`);
          return;
        }
        index++; // consume '{'
        branchCount++;
        parseMessage(true);

        if (stripped[index] !== "}") {
          errors.push(`Unclosed branch "${selector}" in ICU ${formatType} "${name}"`);
          return;
        }
        index++; // consume '}'
      }

      errors.push(`Unclosed ICU ${formatType} argument "${name}"`);
      return;
    }

    // Simple ICU style (e.g. {amount, number, currency})
    while (index < stripped.length && stripped[index] !== "}") {
      index++;
    }
    if (stripped[index] === "}") {
      index++;
    } else {
      errors.push(`Unclosed ICU ${formatType} argument "${name}"`);
    }
  }

  parseMessage(false);

  return {
    placeholders: [...placeholders].toSorted(),
    errors,
  };
}

/**
 * Checks zh-CN values against English source values for:
 * 1. Blank/whitespace-only zh-CN values where en is non-empty (allows intentional both-empty).
 * 2. ICU syntax errors in zh-CN.
 * 3. Missing or extra placeholders / ICU parameter names compared to en.
 */
export function checkZhCnValues(
  enValues: Map<string, unknown>,
  zhValues: Map<string, unknown>,
  keyToFile?: Map<string, string>
): ZhCnIssue[] {
  const issues: ZhCnIssue[] = [];

  for (const [key, enRaw] of enValues) {
    if (!zhValues.has(key)) continue;
    const zhRaw = zhValues.get(key);
    if (typeof enRaw !== "string" || typeof zhRaw !== "string") continue;

    const file = keyToFile?.get(key);
    const enTrimmed = enRaw.trim();
    const zhTrimmed = zhRaw.trim();

    // 1. Blank value check (both-empty is intentionally allowed)
    if (enTrimmed.length > 0 && zhTrimmed.length === 0) {
      issues.push({
        key,
        file,
        kind: "blank_value",
        message: "zh-CN value is empty/whitespace while en is non-empty (triggers English fallback at runtime)",
        enValue: enRaw,
        zhValue: zhRaw,
      });
      continue;
    }

    if (enTrimmed.length === 0 && zhTrimmed.length === 0) {
      continue;
    }

    // 2. Placeholder & ICU check
    const enParsed = parsePlaceholders(enRaw);
    const zhParsed = parsePlaceholders(zhRaw);

    if (zhParsed.errors.length > 0) {
      issues.push({
        key,
        file,
        kind: "icu_syntax_error",
        message: `Invalid ICU/placeholder syntax in zh-CN: ${zhParsed.errors.join("; ")}`,
        enValue: enRaw,
        zhValue: zhRaw,
      });
      continue;
    }

    const enSet = new Set(enParsed.placeholders);
    const zhSet = new Set(zhParsed.placeholders);
    const missing = enParsed.placeholders.filter((p) => !zhSet.has(p));
    const extra = zhParsed.placeholders.filter((p) => !enSet.has(p));

    if (missing.length > 0 || extra.length > 0) {
      const parts: string[] = [];
      if (missing.length > 0) parts.push(`missing ${missing.join(", ")}`);
      if (extra.length > 0) parts.push(`unexpected ${extra.join(", ")}`);
      issues.push({
        key,
        file,
        kind: "placeholder_mismatch",
        message: `Placeholder/ICU parameter mismatch (${parts.join("; ")})`,
        enValue: enRaw,
        zhValue: zhRaw,
      });
    }
  }

  return issues.toSorted((a, b) => a.key.localeCompare(b.key) || a.kind.localeCompare(b.kind));
}

function issueFingerprint(issue: ZhCnIssue): string {
  return `${issue.key}::${issue.kind}::${issue.message}`;
}

/**
 * Separates current zh-CN issues into newly introduced regressions vs pre-existing baseline issues.
 */
export function classifyZhCnIssues(
  currentIssues: ZhCnIssue[],
  baselineIssues: ZhCnIssue[] | null
): ClassifiedZhCnIssues {
  if (!baselineIssues) {
    return { newIssues: currentIssues, historicalIssues: [] };
  }

  const baselineFingerprints = new Set(baselineIssues.map(issueFingerprint));
  const newIssues: ZhCnIssue[] = [];
  const historicalIssues: ZhCnIssue[] = [];

  for (const issue of currentIssues) {
    if (baselineFingerprints.has(issueFingerprint(issue))) {
      historicalIssues.push(issue);
    } else {
      newIssues.push(issue);
    }
  }

  return { newIssues, historicalIssues };
}
