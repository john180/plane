/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isScannedFile, scanSource } from "./hardcoded";

const REPO_ROOT = path.resolve(__dirname, "../../../..");
const SPACE_APP_DIR = path.join(REPO_ROOT, "apps/space");

function walkTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "build" || entry.name === ".react-router") continue;
      results.push(...walkTsFiles(fullPath));
    } else if (entry.isFile() && /\.tsx?$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

describe("apps/space hardcoded copy regression", () => {
  it("reports zero unignored hardcoded English UI hits across apps/space", () => {
    const hits = [];
    for (const fullPath of walkTsFiles(SPACE_APP_DIR)) {
      const relPath = path.relative(REPO_ROOT, fullPath).replaceAll(path.sep, "/");
      if (!isScannedFile(relPath)) continue;
      const source = fs.readFileSync(fullPath, "utf-8");
      hits.push(...scanSource(source, relPath));
    }
    expect(hits).toEqual([]);
  });
});
