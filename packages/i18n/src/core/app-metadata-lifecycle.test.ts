/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { i18nInstance, initPromise, setLanguage } from "./index";

const REPO_ROOT = path.resolve(import.meta.dirname, "../../../..");

const rawKeyTranslator = (key: string) => key;

type TWebMetaDescriptor = { title: string } | { name: string; content: string } | { property: string; content: string };

type TWebMetaI18nLike = {
  isInitialized?: boolean;
  t: (key: string) => string;
  exists?: (key: string) => boolean;
};

type TWebAppMetadataModule = {
  getActivePageHeadCount: () => number;
  resetActivePageHeadRegistry: () => void;
  resolveMetaTranslation: (
    t: (key: string) => string,
    key: string,
    fallback: string,
    hasKey?: (key: string) => boolean
  ) => string;
  resolveWebMetaFallback: (key: string) => string;
  resolveWebMetaText: (key: string, i18n?: TWebMetaI18nLike) => string;
  buildWebRouteTitleMeta: (key: string, i18n?: TWebMetaI18nLike) => TWebMetaDescriptor[];
  buildWebRootMeta: (ogImage: string, i18n?: TWebMetaI18nLike) => TWebMetaDescriptor[];
  syncDefaultAppMetadata: (
    doc: {
      title: string;
      documentElement?: { lang?: string };
      querySelector: (selector: string) => { setAttribute: (name: string, value: string) => void } | null;
    },
    t: (key: string) => string,
    options?: { updateTitleWhenNoPageHead?: boolean; language?: string }
  ) => void;
  registerPageHeadTitle: (
    id: symbol | string,
    title: string | undefined,
    doc: { title: string },
    t: (key: string) => string
  ) => void;
  unregisterPageHeadTitle: (id: symbol | string, doc: { title: string }, t: (key: string) => string) => void;
};

type TAdminAppMetadataModule = {
  getActiveAdminHeadCount: () => number;
  resetActiveAdminHeadRegistry: () => void;
  resolveAdminMetaWithTranslator: (key: string, t: (k: string) => string, hasKey?: (k: string) => boolean) => string;
  resolveAdminManifestHref: (language?: string, baseUrl?: string) => string;
  syncDefaultAdminMetadata: (
    doc: {
      title: string;
      documentElement?: { lang?: string };
      querySelector: (selector: string) => { setAttribute: (name: string, value: string) => void } | null;
    },
    t: (key: string) => string,
    options?: { updateTitleWhenNoActiveHead?: boolean; language?: string; baseUrl?: string }
  ) => void;
  registerAdminDocumentTitle: (
    id: symbol | string,
    title: string | undefined,
    doc: {
      title: string;
      documentElement?: { lang?: string };
      querySelector: (selector: string) => { setAttribute: (name: string, value: string) => void } | null;
    },
    t: (key: string) => string,
    description?: string
  ) => void;
  unregisterAdminDocumentTitle: (
    id: symbol | string,
    doc: {
      title: string;
      documentElement?: { lang?: string };
      querySelector: (selector: string) => { setAttribute: (name: string, value: string) => void } | null;
    },
    t: (key: string) => string
  ) => void;
};

let webAppMetadata: TWebAppMetadataModule;
let adminAppMetadata: TAdminAppMetadataModule;

function getMetaContent(descriptors: TWebMetaDescriptor[], attr: "name" | "property", value: string) {
  return descriptors.find((entry) => attr in entry && (entry as Record<string, string>)[attr] === value);
}

function createMockMetadataDocument(initialAttrs: Record<string, string>, initialLang = "en") {
  const attrs = { ...initialAttrs };
  const doc = {
    title: "Plane | Simple, extensible, open-source project management tool.",
    documentElement: { lang: initialLang },
    querySelector: (selector: string) =>
      selector in attrs
        ? {
            setAttribute: (_name: string, value: string) => {
              attrs[selector] = value;
            },
          }
        : null,
  };
  return { doc, attrs };
}

describe("Batch M: app title, metadata, and manifest bilingual lifecycle", () => {
  beforeAll(async () => {
    await initPromise;
    webAppMetadata = (await import(
      pathToFileURL(path.join(REPO_ROOT, "apps/web/helpers/app-metadata.helper.ts")).href
    )) as TWebAppMetadataModule;
    adminAppMetadata = (await import(
      pathToFileURL(path.join(REPO_ROOT, "apps/admin/helpers/app-metadata.core.ts")).href
    )) as TAdminAppMetadataModule;
  });

  afterEach(async () => {
    webAppMetadata.resetActivePageHeadRegistry();
    adminAppMetadata.resetActiveAdminHeadRegistry();
    await setLanguage("en");
  });

  it("handles Web routes without PageHead, initial zh-CN render, and repeated zh-CN <-> en switching", async () => {
    const { doc, attrs } = createMockMetadataDocument(
      {
        'meta[name="description"]': "Static English description",
        'meta[property="og:title"]': "Plane | Simple, extensible, open-source project management tool.",
        'meta[property="og:description"]': "Static English OG description",
        'meta[property="og:image:alt"]': "Plane - Modern project management",
        'meta[name="twitter:image:alt"]': "Plane - Modern project management",
        'link[rel="manifest"]': "/site.webmanifest.json",
      },
      "zh-CN"
    );

    await setLanguage("zh-CN");
    const tZh = (key: string) => i18nInstance.t(key);
    webAppMetadata.syncDefaultAppMetadata(doc, tZh, { language: "zh-CN" });

    expect(doc.title).toBe("Plane | 简洁、可扩展的开源项目管理工具。");
    expect(attrs['meta[name="description"]']).toBe("开源项目管理工具，轻松管理工作项、周期与产品路线图");
    expect(attrs['meta[property="og:title"]']).toBe("Plane | 简洁、可扩展的开源项目管理工具。");
    expect(attrs['meta[property="og:description"]']).toBe("开源项目管理工具，轻松管理工作项、周期与产品路线图");
    expect(attrs['meta[property="og:image:alt"]']).toBe("Plane - 现代项目管理平台");
    expect(attrs['meta[name="twitter:image:alt"]']).toBe("Plane - 现代项目管理平台");
    expect(attrs['link[rel="manifest"]']).toBe("/site.webmanifest.zh-CN.json");

    // Repeated switch: zh-CN -> en -> zh-CN
    await setLanguage("en");
    const tEn = (key: string) => i18nInstance.t(key);
    webAppMetadata.syncDefaultAppMetadata(doc, tEn, { language: "en" });
    expect(doc.title).toBe("Plane | Simple, extensible, open-source project management tool.");
    expect(attrs['meta[name="description"]']).toBe(
      "Open-source project management tool to manage work items, cycles, and product roadmaps easily"
    );
    expect(attrs['link[rel="manifest"]']).toBe("/site.webmanifest.json");

    await setLanguage("zh-CN");
    webAppMetadata.syncDefaultAppMetadata(doc, (key: string) => i18nInstance.t(key), { language: "zh-CN" });
    expect(doc.title).toBe("Plane | 简洁、可扩展的开源项目管理工具。");
    expect(attrs['link[rel="manifest"]']).toBe("/site.webmanifest.zh-CN.json");
  });

  it("preserves nested PageHead stack order across language switches, loading undefined titles, and unmounts", async () => {
    const { doc } = createMockMetadataDocument({});
    await setLanguage("zh-CN");
    const tZh = (key: string) => i18nInstance.t(key);

    const parentId = ":r-parent:";
    const childId = ":r-child:";

    // 1. Parent mounts with custom project title
    webAppMetadata.registerPageHeadTitle(parentId, "Apollo 研发中心 - 页面", doc, tZh);
    expect(doc.title).toBe("Apollo 研发中心 - 页面");
    expect(webAppMetadata.getActivePageHeadCount()).toBe(1);

    // 2. Child mounts with custom page title
    webAppMetadata.registerPageHeadTitle(childId, "Q4 架构设计评审", doc, tZh);
    expect(doc.title).toBe("Q4 架构设计评审");
    expect(webAppMetadata.getActivePageHeadCount()).toBe(2);

    // 3. Language switches to en: parent re-registers AFTER child, must NOT clobber child title
    await setLanguage("en");
    const tEn = (key: string) => i18nInstance.t(key);
    webAppMetadata.registerPageHeadTitle(childId, "Q4 架构设计评审", doc, tEn);
    webAppMetadata.registerPageHeadTitle(parentId, "Apollo 研发中心 - Pages", doc, tEn);
    expect(doc.title).toBe("Q4 架构设计评审");

    // 4. DefaultAppMetadata sync while nested PageHead is active must NOT clobber custom user title
    webAppMetadata.syncDefaultAppMetadata(doc, tEn, { language: "en" });
    expect(doc.title).toBe("Q4 架构设计评审");

    // 5. Child temporarily has undefined title (loading) -> falls back to parent title, not default
    webAppMetadata.registerPageHeadTitle(childId, undefined, doc, tEn);
    expect(doc.title).toBe("Apollo 研发中心 - Pages");

    // 6. Child unmounts -> restores parent title
    webAppMetadata.unregisterPageHeadTitle(childId, doc, tEn);
    expect(doc.title).toBe("Apollo 研发中心 - Pages");
    expect(webAppMetadata.getActivePageHeadCount()).toBe(1);

    // 7. Parent unmounts after switching back to zh-CN -> restores zh-CN default title
    await setLanguage("zh-CN");
    webAppMetadata.unregisterPageHeadTitle(parentId, doc, (key: string) => i18nInstance.t(key));
    expect(webAppMetadata.getActivePageHeadCount()).toBe(0);
    expect(doc.title).toBe("Plane | 简洁、可扩展的开源项目管理工具。");
  });

  it("survives React StrictMode mount -> unmount -> remount cleanly without leaking entries or reverting to English", async () => {
    const { doc } = createMockMetadataDocument({});
    await setLanguage("zh-CN");
    const tZh = (key: string) => i18nInstance.t(key);
    const id = ":r-strict:";

    // First mount
    webAppMetadata.registerPageHeadTitle(id, "自定义项目名 - 工作项", doc, tZh);
    expect(webAppMetadata.getActivePageHeadCount()).toBe(1);
    expect(doc.title).toBe("自定义项目名 - 工作项");

    // StrictMode simulated unmount
    webAppMetadata.unregisterPageHeadTitle(id, doc, tZh);
    expect(webAppMetadata.getActivePageHeadCount()).toBe(0);
    expect(doc.title).toBe("Plane | 简洁、可扩展的开源项目管理工具。");

    // StrictMode simulated remount
    webAppMetadata.registerPageHeadTitle(id, "自定义项目名 - 工作项", doc, tZh);
    expect(webAppMetadata.getActivePageHeadCount()).toBe(1);
    expect(doc.title).toBe("自定义项目名 - 工作项");

    // Final real unmount
    webAppMetadata.unregisterPageHeadTitle(id, doc, tZh);
    expect(webAppMetadata.getActivePageHeadCount()).toBe(0);
    expect(doc.title).toBe("Plane | 简洁、可扩展的开源项目管理工具。");
  });

  it("never exposes raw web_shell.* or admin.meta.* keys when translator is uninitialized", () => {
    const { doc: webDoc, attrs: webAttrs } = createMockMetadataDocument({
      'meta[name="description"]': "",
      'meta[property="og:title"]': "",
      'meta[property="og:description"]': "",
      'meta[property="og:image:alt"]': "",
      'meta[name="twitter:image:alt"]': "",
    });

    webAppMetadata.syncDefaultAppMetadata(webDoc, rawKeyTranslator);
    expect(webDoc.title).not.toContain("web_shell.");
    expect(webAttrs['meta[name="description"]']).not.toContain("web_shell.");
    expect(webAttrs['meta[property="og:title"]']).not.toContain("web_shell.");
    expect(webAttrs['meta[property="og:image:alt"]']).not.toContain("web_shell.");

    const notFoundFallback = webAppMetadata.resolveMetaTranslation(
      rawKeyTranslator,
      "web_shell.app.not_found_title",
      webAppMetadata.resolveWebMetaFallback("web_shell.app.not_found_title"),
      () => false
    );
    expect(notFoundFallback).toBe("404 - Page Not Found");
    expect(notFoundFallback).not.toContain("web_shell.");

    const adminTitleFallback = adminAppMetadata.resolveAdminMetaWithTranslator(
      "admin.meta.app_title",
      rawKeyTranslator,
      () => false
    );
    const adminDescFallback = adminAppMetadata.resolveAdminMetaWithTranslator(
      "admin.meta.app_description",
      rawKeyTranslator,
      () => false
    );
    expect(adminTitleFallback).not.toContain("admin.meta.");
    expect(adminDescFallback).not.toContain("admin.meta.");
    expect(adminTitleFallback).toBe("Plane | Simple, extensible, open-source project management tool.");
  });

  it("synchronizes Admin metadata, page title/description lifecycle, and subpath-aware manifest href", async () => {
    expect(adminAppMetadata.resolveAdminManifestHref("en", "/")).toBe("/site.webmanifest.json");
    expect(adminAppMetadata.resolveAdminManifestHref("zh-CN", "/")).toBe("/site.webmanifest.zh-CN.json");
    expect(adminAppMetadata.resolveAdminManifestHref("en", "/god-mode")).toBe("/god-mode/site.webmanifest.json");
    expect(adminAppMetadata.resolveAdminManifestHref("zh-CN", "/god-mode/")).toBe(
      "/god-mode/site.webmanifest.zh-CN.json"
    );

    const { doc, attrs } = createMockMetadataDocument(
      {
        'meta[name="description"]': "Static English",
        'meta[property="og:title"]': "Static English",
        'meta[property="og:description"]': "Static English",
        'link[rel="manifest"]': "/god-mode/site.webmanifest.json",
      },
      "zh-CN"
    );

    await setLanguage("zh-CN");
    const tZh = (key: string) => i18nInstance.t(key);

    // 1. Default Admin metadata without active page hook
    adminAppMetadata.syncDefaultAdminMetadata(doc, tZh, { language: "zh-CN", baseUrl: "/god-mode/" });
    expect(doc.title).toBe("Plane | 简洁、可扩展的开源项目管理工具");
    expect(attrs['meta[name="description"]']).toBe("开源项目管理工具，助您安心管理工作项、迭代与产品路线图。");
    expect(attrs['meta[property="og:title"]']).toBe("Plane | 简洁、可扩展的开源项目管理工具");
    expect(attrs['link[rel="manifest"]']).toBe("/god-mode/site.webmanifest.zh-CN.json");

    // 2. Admin home registers custom title & description
    const homeId = ":r-admin-home:";
    adminAppMetadata.registerAdminDocumentTitle(
      homeId,
      tZh("admin.meta.home_title"),
      doc,
      tZh,
      tZh("admin.meta.home_description")
    );
    expect(doc.title).toBe("管理端 - 实例初始化与登录");
    expect(attrs['meta[name="description"]']).toBe("配置您的 Plane 实例或登录管理端。");

    // Sync must not clobber active home title/description
    adminAppMetadata.syncDefaultAdminMetadata(doc, tZh, { language: "zh-CN", baseUrl: "/god-mode/" });
    expect(doc.title).toBe("管理端 - 实例初始化与登录");
    expect(attrs['meta[name="description"]']).toBe("配置您的 Plane 实例或登录管理端。");

    // 3. Switch to en and unmount -> restores English default metadata & manifest
    await setLanguage("en");
    const tEn = (key: string) => i18nInstance.t(key);
    adminAppMetadata.unregisterAdminDocumentTitle(homeId, doc, tEn);
    adminAppMetadata.syncDefaultAdminMetadata(doc, tEn, { language: "en", baseUrl: "/god-mode/" });
    expect(adminAppMetadata.getActiveAdminHeadCount()).toBe(0);
    expect(doc.title).toBe("Plane | Simple, extensible, open-source project management tool.");
    expect(attrs['link[rel="manifest"]']).toBe("/god-mode/site.webmanifest.json");
  });

  it("enforces Web/Admin manifest bilingual parity, removes duplicate Web manifest link, and keeps Space untouched", () => {
    const webRoot = fs.readFileSync(path.join(REPO_ROOT, "apps/web/app/root.tsx"), "utf8");
    const webManifestLinks = webRoot.match(/rel:\s*["']manifest["']/g) ?? [];
    expect(webManifestLinks).toHaveLength(1);
    expect(webRoot).toContain('href: "/site.webmanifest.json"');
    expect(webRoot).not.toContain('href: "/manifest.json"');
    expect(fs.existsSync(path.join(REPO_ROOT, "apps/web/public/manifest.json"))).toBe(true);

    const webManifestEn = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, "apps/web/public/site.webmanifest.json"), "utf8")
    );
    const webManifestZh = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, "apps/web/public/site.webmanifest.zh-CN.json"), "utf8")
    );
    expect(webManifestZh.name).toBe(webManifestEn.name);
    expect(webManifestZh.short_name).toBe(webManifestEn.short_name);
    expect(webManifestZh.start_url).toBe(webManifestEn.start_url);
    expect(webManifestZh.display).toBe(webManifestEn.display);
    expect(webManifestZh.icons).toEqual(webManifestEn.icons);
    expect(webManifestEn.description).toBe(i18nInstance.t("app_metadata.web.manifest_description", { lng: "en" }));
    expect(webManifestZh.description).toBe(i18nInstance.t("app_metadata.web.manifest_description", { lng: "zh-CN" }));

    const adminManifestEn = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, "apps/admin/public/site.webmanifest.json"), "utf8")
    );
    const adminManifestZh = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, "apps/admin/public/site.webmanifest.zh-CN.json"), "utf8")
    );
    expect(adminManifestZh.name).toBe("Plane God Mode");
    expect(adminManifestZh.short_name).toBe("Plane God Mode");
    expect(adminManifestZh.start_url).toBe(adminManifestEn.start_url);
    expect(adminManifestZh.icons).toEqual(adminManifestEn.icons);
    expect(adminManifestEn.icons.every((icon: { src: string }) => icon.src.startsWith("./favicon/"))).toBe(true);
    expect(adminManifestEn.description).toBe(i18nInstance.t("app_metadata.admin.manifest_description", { lng: "en" }));
    expect(adminManifestZh.description).toBe(
      i18nInstance.t("app_metadata.admin.manifest_description", { lng: "zh-CN" })
    );

    // Space active manifest remains empty-name & without description (recorded fact, untouched)
    const spaceActiveManifest = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, "apps/space/app/assets/favicon/site.webmanifest"), "utf8")
    );
    expect(spaceActiveManifest.name).toBe("");
    expect(spaceActiveManifest.description).toBeUndefined();

    // Dedicated batch-M route title keys exist in both locales
    const routeKeys = [
      "app_metadata.web.routes.onboarding_title",
      "app_metadata.web.routes.create_workspace_title",
      "app_metadata.web.routes.invitations_title",
      "app_metadata.web.routes.workspace_invitations_title",
    ] as const;
    for (const key of routeKeys) {
      const enVal = i18nInstance.t(key, { lng: "en" });
      const zhVal = i18nInstance.t(key, { lng: "zh-CN" });
      expect(enVal).toBeTruthy();
      expect(zhVal).toBeTruthy();
      expect(enVal).not.toBe(key);
      expect(zhVal).not.toBe(key);
      expect(zhVal).not.toBe(enVal);
    }
  });

  it("evaluates Web layout route meta and root meta across uninitialized, zh-CN, en, and repeated switching", async () => {
    const uninitializedI18n: TWebMetaI18nLike = {
      isInitialized: false,
      t: rawKeyTranslator,
      exists: () => false,
    };
    const missingKeyI18n: TWebMetaI18nLike = {
      isInitialized: true,
      t: rawKeyTranslator,
      exists: () => false,
    };

    const layoutRoutes = [
      {
        file: "apps/web/app/(all)/create-workspace/layout.tsx",
        key: "app_metadata.web.routes.create_workspace_title",
        en: "Create Workspace",
        zh: "创建工作区",
      },
      {
        file: "apps/web/app/(all)/invitations/layout.tsx",
        key: "app_metadata.web.routes.invitations_title",
        en: "Invitations",
        zh: "邀请",
      },
      {
        file: "apps/web/app/(all)/onboarding/layout.tsx",
        key: "app_metadata.web.routes.onboarding_title",
        en: "Onboarding",
        zh: "新手引导",
      },
      {
        file: "apps/web/app/(all)/workspace-invitations/layout.tsx",
        key: "app_metadata.web.routes.workspace_invitations_title",
        en: "Workspace Invitations",
        zh: "工作区邀请",
      },
    ] as const;

    // 1. Verify each layout file wires both PageHead and meta to the same key with no hardcoded title or ignore
    for (const route of layoutRoutes) {
      const source = fs.readFileSync(path.join(REPO_ROOT, route.file), "utf8");
      expect(source).toContain(`<PageHead title={t("${route.key}")} />`);
      expect(source).toContain(`buildWebRouteTitleMeta("${route.key}")`);
      expect(source).not.toContain(`title: "${route.en}"`);
      expect(source).not.toContain("i18n-ignore");
    }

    const webRootSource = fs.readFileSync(path.join(REPO_ROOT, "apps/web/app/root.tsx"), "utf8");
    expect(webRootSource).toContain("export const meta: Route.MetaFunction = () => buildWebRootMeta(ogImage);");
    expect(webRootSource).not.toContain("i18n-ignore");

    // 2. Uninitialized & missing-key states safely fall back to English without leaking raw keys
    for (const route of layoutRoutes) {
      const uninitMeta = webAppMetadata.buildWebRouteTitleMeta(route.key, uninitializedI18n);
      const missingMeta = webAppMetadata.buildWebRouteTitleMeta(route.key, missingKeyI18n);
      expect(uninitMeta).toEqual([{ title: route.en }]);
      expect(missingMeta).toEqual([{ title: route.en }]);
      expect(JSON.stringify(uninitMeta)).not.toContain("app_metadata.");
    }

    const uninitRootMeta = webAppMetadata.buildWebRootMeta("/assets/og-image.png", uninitializedI18n);
    expect(uninitRootMeta).toHaveLength(15);
    expect(uninitRootMeta[0]).toEqual({
      title: "Plane | Simple, extensible, open-source project management tool.",
    });
    expect(getMetaContent(uninitRootMeta, "name", "description")).toEqual({
      name: "description",
      content: "Open-source project management tool to manage work items, cycles, and product roadmaps easily",
    });
    expect(getMetaContent(uninitRootMeta, "property", "og:title")).toEqual({
      property: "og:title",
      content: "Plane | Simple, extensible, open-source project management tool.",
    });
    expect(getMetaContent(uninitRootMeta, "property", "og:description")).toEqual({
      property: "og:description",
      content: "Open-source project management tool to manage work items, cycles, and product roadmaps easily",
    });
    expect(getMetaContent(uninitRootMeta, "property", "og:image:alt")).toEqual({
      property: "og:image:alt",
      content: "Plane - Modern project management",
    });
    expect(getMetaContent(uninitRootMeta, "name", "twitter:image:alt")).toEqual({
      name: "twitter:image:alt",
      content: "Plane - Modern project management",
    });
    expect(getMetaContent(uninitRootMeta, "property", "og:image")).toEqual({
      property: "og:image",
      content: "/assets/og-image.png",
    });
    expect(getMetaContent(uninitRootMeta, "name", "keywords")).toBeTruthy();
    expect(getMetaContent(uninitRootMeta, "name", "twitter:site")).toEqual({
      name: "twitter:site",
      content: "@planepowers",
    });
    expect(getMetaContent(uninitRootMeta, "name", "twitter:card")).toEqual({
      name: "twitter:card",
      content: "summary_large_image",
    });
    expect(JSON.stringify(uninitRootMeta)).not.toContain("web_shell.");

    // 3. Real i18nInstance across en -> zh-CN -> en -> zh-CN cycle
    const assertMetaForLanguage = async (lng: "en" | "zh-CN") => {
      await setLanguage(lng);

      for (const route of layoutRoutes) {
        const expectedTitle = lng === "zh-CN" ? route.zh : route.en;
        expect(webAppMetadata.buildWebRouteTitleMeta(route.key)).toEqual([{ title: expectedTitle }]);
        expect(webAppMetadata.resolveWebMetaText(route.key)).toBe(i18nInstance.t(route.key));
      }

      const rootMeta = webAppMetadata.buildWebRootMeta("/assets/og-image.png");
      expect(rootMeta).toHaveLength(15);
      const expectedRootTitle =
        lng === "zh-CN"
          ? "Plane | 简洁、可扩展的开源项目管理工具。"
          : "Plane | Simple, extensible, open-source project management tool.";
      const expectedRootDesc =
        lng === "zh-CN"
          ? "开源项目管理工具，轻松管理工作项、周期与产品路线图"
          : "Open-source project management tool to manage work items, cycles, and product roadmaps easily";
      const expectedImageAlt = lng === "zh-CN" ? "Plane - 现代项目管理平台" : "Plane - Modern project management";

      expect(rootMeta[0]).toEqual({ title: expectedRootTitle });
      expect(getMetaContent(rootMeta, "name", "description")).toEqual({
        name: "description",
        content: expectedRootDesc,
      });
      expect(getMetaContent(rootMeta, "property", "og:title")).toEqual({
        property: "og:title",
        content: expectedRootTitle,
      });
      expect(getMetaContent(rootMeta, "property", "og:description")).toEqual({
        property: "og:description",
        content: expectedRootDesc,
      });
      expect(getMetaContent(rootMeta, "property", "og:image:alt")).toEqual({
        property: "og:image:alt",
        content: expectedImageAlt,
      });
      expect(getMetaContent(rootMeta, "name", "twitter:image:alt")).toEqual({
        name: "twitter:image:alt",
        content: expectedImageAlt,
      });
      expect(getMetaContent(rootMeta, "property", "og:image")).toEqual({
        property: "og:image",
        content: "/assets/og-image.png",
      });
      expect(getMetaContent(rootMeta, "name", "twitter:image")).toEqual({
        name: "twitter:image",
        content: "/assets/og-image.png",
      });
    };

    await assertMetaForLanguage("en");
    await assertMetaForLanguage("zh-CN");
    await assertMetaForLanguage("en");
    await assertMetaForLanguage("zh-CN");
  });
});
