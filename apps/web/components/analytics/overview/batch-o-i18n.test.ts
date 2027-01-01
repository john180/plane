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
import type { IProjectView, IWorkspaceView, TIssue } from "@plane/types";
import { EViewAccess } from "@plane/types";
import { buildDraftIssuePayload } from "../../issues/issue-modal/draft-issue.helpers";
import {
  getDefaultProjectViewDetailPayload,
  getDefaultWorkspaceViewDetailPayload,
} from "../../work-item-filters/filters-hoc/view-defaults";
import { getProjectInsightsRadars } from "./project-insights.helpers";

type LocaleDict = Record<string, unknown>;

const currentDir = dirname(fileURLToPath(import.meta.url));
const localesRoot = resolve(currentDir, "../../../../../packages/i18n/src/locales");

function loadLocaleBundle(lang: "en" | "zh-CN"): LocaleDict {
  const namespaces = ["common", "reporting"] as const;
  return Object.assign(
    {},
    ...namespaces.map((ns) => JSON.parse(readFileSync(resolve(localesRoot, lang, `${ns}.json`), "utf8")) as LocaleDict)
  );
}

const bundles: Record<"en" | "zh-CN", LocaleDict> = {
  en: loadLocaleBundle("en"),
  "zh-CN": loadLocaleBundle("zh-CN"),
};

function resolveKey(obj: LocaleDict, key: string): string {
  const parts = key.split(".");
  let current: unknown = obj;
  for (const part of parts) {
    if (current && typeof current === "object" && part in (current as LocaleDict)) {
      current = (current as LocaleDict)[part];
    } else {
      return key;
    }
  }
  return typeof current === "string" ? current : key;
}

const makeTranslator = (lang: "en" | "zh-CN") => (key: string) => resolveKey(bundles[lang], key);

describe("Batch O runtime regression: chart tooltips and untitled defaults", () => {
  it("localizes ProjectInsights radar series name via reporting.analytics.count while preserving key='count'", () => {
    const tEn = makeTranslator("en");
    const tZh = makeTranslator("zh-CN");

    const enRadars = getProjectInsightsRadars(tEn("reporting.analytics.count"));
    assert.equal(enRadars.length, 1);
    assert.equal(enRadars[0].key, "count");
    assert.equal(enRadars[0].name, "Count");

    const zhRadars = getProjectInsightsRadars(tZh("reporting.analytics.count"));
    assert.equal(zhRadars.length, 1);
    assert.equal(zhRadars[0].key, "count");
    assert.equal(zhRadars[0].name, "数量");

    // Switching back to en updates cleanly
    const enAgain = getProjectInsightsRadars(tEn("reporting.analytics.count"));
    assert.equal(enAgain[0].name, "Count");
  });

  it("localizes new project/workspace view default names while preserving copy suffix, payload shape, and user-named 'Untitled'", () => {
    const tEn = makeTranslator("en");
    const tZh = makeTranslator("zh-CN");

    // New view without existing viewDetails uses current locale's untitled label
    const newProjectViewEn = getDefaultProjectViewDetailPayload(null, tEn("untitled"));
    assert.deepEqual(newProjectViewEn, {
      name: "Untitled",
      description: "",
      logo_props: undefined,
      access: EViewAccess.PUBLIC,
    });

    const newProjectViewZh = getDefaultProjectViewDetailPayload(null, tZh("untitled"));
    assert.deepEqual(newProjectViewZh, {
      name: "未命名",
      description: "",
      logo_props: undefined,
      access: EViewAccess.PUBLIC,
    });

    const newWorkspaceViewEn = getDefaultWorkspaceViewDetailPayload(null, tEn("untitled"));
    assert.deepEqual(newWorkspaceViewEn, {
      name: "Untitled",
      description: "",
      access: EViewAccess.PUBLIC,
    });

    const newWorkspaceViewZh = getDefaultWorkspaceViewDetailPayload(null, tZh("untitled"));
    assert.deepEqual(newWorkspaceViewZh, {
      name: "未命名",
      description: "",
      access: EViewAccess.PUBLIC,
    });

    // Existing view (custom name or user explicitly named "Untitled") preserves name and " 2" suffix
    const existingProjectView = {
      name: "Untitled",
      description: "User authored view",
      logo_props: { in_use: "icon" },
      access: EViewAccess.PRIVATE,
    } as unknown as IProjectView;

    assert.deepEqual(getDefaultProjectViewDetailPayload(existingProjectView, tZh("untitled")), {
      name: "Untitled 2",
      description: "User authored view",
      logo_props: { in_use: "icon" },
      access: EViewAccess.PRIVATE,
    });

    const existingWorkspaceView = {
      name: "Q2 Priorities",
      description: "Global view",
      access: EViewAccess.PRIVATE,
    } as unknown as IWorkspaceView;

    assert.deepEqual(getDefaultWorkspaceViewDetailPayload(existingWorkspaceView, tZh("untitled")), {
      name: "Q2 Priorities 2",
      description: "Global view",
      access: EViewAccess.PRIVATE,
    });
  });

  it("localizes blank draft issue names while preserving custom names and user-named 'Untitled'", () => {
    const tEn = makeTranslator("en");
    const tZh = makeTranslator("zh-CN");

    // Empty / whitespace-only / undefined names use localized untitled label
    assert.equal(buildDraftIssuePayload({ name: "" }, "proj-1", tEn("untitled")).name, "Untitled");
    assert.equal(buildDraftIssuePayload({ name: "" }, "proj-1", tZh("untitled")).name, "未命名");
    assert.equal(buildDraftIssuePayload({ name: "   " }, "proj-1", tZh("untitled")).name, "未命名");
    assert.equal(buildDraftIssuePayload({ priority: "high" }, "proj-1", tZh("untitled")).name, "未命名");

    // User explicitly naming a draft "Untitled" is preserved verbatim even in zh-CN
    assert.equal(buildDraftIssuePayload({ name: "Untitled" }, "proj-1", tZh("untitled")).name, "Untitled");
    assert.equal(buildDraftIssuePayload({ name: "  Untitled  " }, "proj-1", tZh("untitled")).name, "Untitled");

    // Custom names are trimmed and payload fields remain intact
    const customPayload = buildDraftIssuePayload(
      { name: "  Fix tooltip  ", priority: "urgent" } as Partial<TIssue>,
      "proj-42",
      tZh("untitled")
    );
    assert.deepEqual(customPayload, {
      name: "Fix tooltip",
      priority: "urgent",
      project_id: "proj-42",
    });
  });
});
