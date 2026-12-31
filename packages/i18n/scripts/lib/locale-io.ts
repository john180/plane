/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export const LOCALES_DIR = path.resolve(import.meta.dirname, "../../src/locales");
export const REPO_ROOT = path.resolve(import.meta.dirname, "../../../..");

/** Recursively flatten an object into dot-notation keys. */
export function flattenKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  return [...flattenValues(obj, prefix).keys()];
}

/** Recursively flatten an object into a map of dot-notation keys to leaf values. */
export function flattenValues(obj: Record<string, unknown>, prefix = ""): Map<string, unknown> {
  const entries = new Map<string, unknown>();
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === "object" && !Array.isArray(v)) {
      for (const [nestedKey, nestedValue] of flattenValues(v as Record<string, unknown>, full)) {
        entries.set(nestedKey, nestedValue);
      }
    } else {
      entries.set(full, v);
    }
  }
  return entries;
}

/** Parse JSON from a file, including the file path in any error message. */
export function readJsonFile(filePath: string): Record<string, unknown> {
  const raw = fs.readFileSync(filePath, "utf-8");
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to parse JSON at ${filePath}: ${message}`, { cause: err });
  }
}

export interface NamespaceData {
  name: string; // file stem, e.g. "common"
  keys: Set<string>;
  values: Map<string, unknown>;
  data: Record<string, unknown>; // original parsed object
}

export interface LocaleData {
  locale: string;
  namespaces: NamespaceData[];
  allKeys: Set<string>;
  allValues: Map<string, unknown>;
  keyToNamespace: Map<string, string>;
}

export function listLocales(): string[] {
  const entries = fs.readdirSync(LOCALES_DIR, { withFileTypes: true });
  return entries
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .toSorted();
}

export function loadLocale(locale: string): LocaleData {
  const localeDir = path.join(LOCALES_DIR, locale);
  const files = fs
    .readdirSync(localeDir)
    .filter((f) => f.endsWith(".json"))
    .toSorted();

  const namespaces: NamespaceData[] = [];
  const allKeys = new Set<string>();
  const allValues = new Map<string, unknown>();
  const keyToNamespace = new Map<string, string>();

  for (const file of files) {
    const filePath = path.join(localeDir, file);
    const data = readJsonFile(filePath);
    const name = path.basename(file, ".json");
    const values = flattenValues(data);
    const keySet = new Set(values.keys());
    namespaces.push({ name, keys: keySet, values, data });
    for (const [key, value] of values) {
      allKeys.add(key);
      allValues.set(key, value);
      keyToNamespace.set(key, `${name}.json`);
    }
  }

  return { locale, namespaces, allKeys, allValues, keyToNamespace };
}

/** Load a locale snapshot from a specific Git revision (e.g. merge-base commit). */
export function loadLocaleFromGit(ref: string, locale: string, cwd = REPO_ROOT): LocaleData | null {
  const relDir = `packages/i18n/src/locales/${locale}`;
  let treeOutput: string;
  try {
    treeOutput = execFileSync("git", ["ls-tree", "--name-only", `${ref}:${relDir}`], {
      cwd,
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch {
    return null;
  }

  const files = treeOutput
    .split("\n")
    .map((line) => line.trim())
    .filter((file) => file.endsWith(".json"))
    .toSorted();

  const namespaces: NamespaceData[] = [];
  const allKeys = new Set<string>();
  const allValues = new Map<string, unknown>();
  const keyToNamespace = new Map<string, string>();

  for (const file of files) {
    const raw = execFileSync("git", ["show", `${ref}:${relDir}/${file}`], {
      cwd,
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    const data = JSON.parse(raw) as Record<string, unknown>;
    const name = path.basename(file, ".json");
    const values = flattenValues(data);
    const keySet = new Set(values.keys());
    namespaces.push({ name, keys: keySet, values, data });
    for (const [key, value] of values) {
      allKeys.add(key);
      allValues.set(key, value);
      keyToNamespace.set(key, `${name}.json`);
    }
  }

  return { locale, namespaces, allKeys, allValues, keyToNamespace };
}
