/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { getViewName } from "./project-views";

const currentDir = dirname(fileURLToPath(import.meta.url));
const localesRoot = resolve(currentDir, "../../i18n/src/locales");

const enCommon = JSON.parse(readFileSync(resolve(localesRoot, "en/common.json"), "utf8")) as { untitled: string };
const zhCommon = JSON.parse(readFileSync(resolve(localesRoot, "zh-CN/common.json"), "utf8")) as { untitled: string };

describe("getViewName localization and search consistency", () => {
  it("returns localized untitled label for blank or whitespace-only names across language switches", () => {
    assert.equal(getViewName("", enCommon.untitled), "Untitled");
    assert.equal(getViewName("   ", enCommon.untitled), "Untitled");

    assert.equal(getViewName("", zhCommon.untitled), "未命名");
    assert.equal(getViewName("   ", zhCommon.untitled), "未命名");

    // Switching back to en updates fallback cleanly
    assert.equal(getViewName("", enCommon.untitled), "Untitled");
  });

  it("preserves undefined, custom view names, and user-authored 'Untitled' names", () => {
    assert.equal(getViewName(undefined, zhCommon.untitled), "");
    assert.equal(getViewName("Sprint Backlog", zhCommon.untitled), "Sprint Backlog");
    assert.equal(getViewName("核心视图", enCommon.untitled), "核心视图");
    // User explicitly named the view "Untitled" — never rewrite it in zh-CN
    assert.equal(getViewName("Untitled", zhCommon.untitled), "Untitled");
  });

  it("keeps backward-compatible default fallback when called with a single argument", () => {
    assert.equal(getViewName(""), "Untitled");
    assert.equal(getViewName("   "), "Untitled");
    assert.equal(getViewName("Custom View"), "Custom View");
    assert.equal(getViewName(undefined), "");
  });

  it("keeps display name and search matching consistent across en and zh-CN", () => {
    const views = [
      { id: "blank", name: "" },
      { id: "spaces", name: "   " },
      { id: "user-untitled", name: "Untitled" },
      { id: "custom", name: "Backend Roadmap" },
    ];

    const searchViews = (query: string, untitledLabel: string) =>
      views
        .filter((view) => getViewName(view.name, untitledLabel).toLowerCase().includes(query.toLowerCase()))
        .map((view) => view.id);

    // In zh-CN, searching "未命名" finds unnamed views, while searching "Untitled" finds the user-named view
    assert.deepEqual(searchViews("未命名", zhCommon.untitled), ["blank", "spaces"]);
    assert.deepEqual(searchViews("Untitled", zhCommon.untitled), ["user-untitled"]);

    // In en, searching "Untitled" finds unnamed views and user-named "Untitled"
    assert.deepEqual(searchViews("Untitled", enCommon.untitled), ["blank", "spaces", "user-untitled"]);
    assert.deepEqual(searchViews("未命名", enCommon.untitled), []);
  });
});
