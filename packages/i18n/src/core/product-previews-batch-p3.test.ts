/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import React from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { NAMESPACES } from "../constants/namespaces";
import enProductPreviews from "../locales/en/product-previews.json";
import zhProductPreviews from "../locales/zh-CN/product-previews.json";
import { TranslationProvider } from "../provider";
import { i18nInstance, initPromise, setLanguage } from "./index";

const REPO_ROOT = path.resolve(import.meta.dirname, "../../../..");
const webRequire = createRequire(path.join(REPO_ROOT, "apps/web/package.json"));
const { renderToStaticMarkup } = webRequire("react-dom/server") as {
  renderToStaticMarkup: (element: React.ReactElement) => string;
};

function collectLeafKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys;
}

describe("Batch P3 product-previews namespace, bilingual switching, and preview rendering", () => {
  beforeEach(async () => {
    await initPromise;
    await setLanguage("en");
  });

  it("registers product-previews in NAMESPACES with strict en and zh-CN key parity", () => {
    expect(NAMESPACES).toContain("product-previews");
    expect(collectLeafKeys(zhProductPreviews)).toEqual(collectLeafKeys(enProductPreviews));
  });

  it("switches product-previews labels and ICU plurals across en -> zh-CN -> en", async () => {
    expect(i18nInstance.t("product_previews.demo_badge")).toBe("Sample preview");
    expect(i18nInstance.t("product_previews.cycles.days_left", { count: 1 })).toBe("1 day left");
    expect(i18nInstance.t("product_previews.cycles.days_left", { count: 5 })).toBe("5 days left");
    expect(i18nInstance.t("product_previews.views.filters_count", { count: 3 })).toBe("3 filters");
    expect(i18nInstance.t("product_previews.cycles.work_items_ratio", { completed: 16, total: 23 })).toBe(
      "16/23 work items"
    );

    await setLanguage("zh-CN");
    expect(i18nInstance.t("product_previews.demo_badge")).toBe("示例预览");
    expect(i18nInstance.t("product_previews.cycles.days_left", { count: 5 })).toBe("剩余 5 天");
    expect(i18nInstance.t("product_previews.views.filters_count", { count: 3 })).toBe("3 项筛选");
    expect(i18nInstance.t("product_previews.cycles.work_items_ratio", { completed: 16, total: 23 })).toBe(
      "16/23 个工作项"
    );
    expect(i18nInstance.t("product_previews.no_projects.card_title")).toBe("即将开启精彩项目");

    await setLanguage("en");
    expect(i18nInstance.t("product_previews.demo_badge")).toBe("Sample preview");
    expect(i18nInstance.t("product_previews.no_projects.card_title")).toBe("Exciting project ahead");
  });

  it("renders all six ProductFeaturePreview scenes in zh-CN without English UI leakage or interactive elements", async () => {
    await setLanguage("zh-CN");
    const previewModulePath = path.join(REPO_ROOT, "apps/web/components/previews/product-feature-preview.tsx");
    const { ProductFeaturePreview } = await import(/* @vite-ignore */ previewModulePath);

    const features = ["work-items", "cycles", "modules", "views", "pages", "intake"] as const;
    const forbiddenEnglishPhrases = [
      "Work items",
      "Start date",
      "Due date",
      "Backlog",
      "In progress",
      "Planned",
      "Snooze",
      "Mark as duplicate",
      "Exciting project ahead",
      "Sample preview",
    ];

    for (const feature of features) {
      for (const variant of ["tour", "empty-state"] as const) {
        const lightHtml = renderToStaticMarkup(
          React.createElement(
            TranslationProvider,
            null,
            React.createElement(ProductFeaturePreview, { feature, variant, isDark: false })
          )
        );
        const darkHtml = renderToStaticMarkup(
          React.createElement(
            TranslationProvider,
            null,
            React.createElement(ProductFeaturePreview, { feature, variant, isDark: true })
          )
        );

        expect(lightHtml).toContain("示例预览");
        expect(lightHtml).toContain('role="img"');
        expect(lightHtml).toContain('aria-hidden="true"');
        expect(lightHtml).toContain("pointer-events-none");
        expect(lightHtml).not.toEqual(darkHtml);

        for (const interactiveTag of ["<button", "<a ", "<input", "<select", "<textarea", "tabindex="]) {
          expect(lightHtml.toLowerCase()).not.toContain(interactiveTag);
        }
        for (const phrase of forbiddenEnglishPhrases) {
          expect(lightHtml).not.toContain(phrase);
        }
      }
    }
  }, 15_000);

  it("renders NoProjectsPreview in zh-CN with light/dark theme differentiation and zero interactive controls", async () => {
    await setLanguage("zh-CN");
    const noProjectsPath = path.join(REPO_ROOT, "apps/web/components/previews/no-projects-preview.tsx");
    const { NoProjectsPreview } = await import(/* @vite-ignore */ noProjectsPath);

    const lightHtml = renderToStaticMarkup(
      React.createElement(TranslationProvider, null, React.createElement(NoProjectsPreview, { isDark: false }))
    );
    const darkHtml = renderToStaticMarkup(
      React.createElement(TranslationProvider, null, React.createElement(NoProjectsPreview, { isDark: true }))
    );

    expect(lightHtml).toContain("示例预览");
    expect(lightHtml).toContain("即将开启精彩项目");
    expect(lightHtml).toContain("DEMO-01 · 示例项目");
    expect(lightHtml).toContain('role="img"');
    expect(lightHtml).toContain('aria-hidden="true"');
    expect(lightHtml).not.toContain("Exciting project ahead");
    expect(lightHtml).not.toEqual(darkHtml);
    for (const interactiveTag of ["<button", "<a ", "<input", "<select", "<textarea", "tabindex="]) {
      expect(lightHtml.toLowerCase()).not.toContain(interactiveTag);
    }
  }, 15_000);

  it("branches strictly on zh-CN in real entrypoints while leaving unrendered dead-code paths untouched", () => {
    const activeEntrypoints = [
      "apps/web/components/onboarding/tour/root.tsx",
      "apps/web/app/(all)/[workspaceSlug]/(projects)/projects/(detail)/[projectId]/cycles/(list)/page.tsx",
      "apps/web/app/(all)/[workspaceSlug]/(projects)/projects/(detail)/[projectId]/intake/page.tsx",
      "apps/web/app/(all)/[workspaceSlug]/(projects)/projects/(detail)/[projectId]/modules/(list)/page.tsx",
      "apps/web/app/(all)/[workspaceSlug]/(projects)/projects/(detail)/[projectId]/pages/(list)/page.tsx",
      "apps/web/app/(all)/[workspaceSlug]/(projects)/projects/(detail)/[projectId]/views/(list)/page.tsx",
      "apps/web/app/(all)/[workspaceSlug]/(settings)/settings/projects/page.tsx",
    ];

    for (const relPath of activeEntrypoints) {
      const source = readFileSync(path.join(REPO_ROOT, relPath), "utf8");
      expect(source).toContain('currentLocale === "zh-CN"');
    }

    const activeCycleRoot = readFileSync(
      path.join(REPO_ROOT, "apps/web/components/cycles/active-cycle/root.tsx"),
      "utf8"
    );
    expect(activeCycleRoot).toContain("activeCycleResolvedPath: _activeCycleResolvedPath");
    expect(activeCycleRoot).not.toContain("ProductFeaturePreview");
  });
});
