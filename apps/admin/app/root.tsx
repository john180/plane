/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect, useState, type ReactNode } from "react";
import { Links, Meta, Outlet, Scripts } from "react-router";
import type { LinksFunction } from "react-router";
import { useTranslation } from "@plane/i18n";
import appleTouchIcon from "@/app/assets/favicon/apple-touch-icon.png?url";
import favicon16 from "@/app/assets/favicon/favicon-16x16.png?url";
import favicon32 from "@/app/assets/favicon/favicon-32x32.png?url";
import faviconIco from "@/app/assets/favicon/favicon.ico?url";
import { LogoSpinner } from "@/components/common/logo-spinner";
import { resolveAdminManifestHref, resolveAdminMetaText } from "@/helpers/app-metadata.helper";
import globalStyles from "@/styles/globals.css?url";
import { AppProviders } from "@/providers";
import type { Route } from "./+types/root";
// fonts
// eslint-disable-next-line import/no-unassigned-import
import "@fontsource-variable/inter";
import interVariableWoff2 from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
// eslint-disable-next-line import/no-unassigned-import
import "@fontsource/material-symbols-rounded";
// eslint-disable-next-line import/no-unassigned-import
import "@fontsource/ibm-plex-mono";

export const links: LinksFunction = () => [
  { rel: "apple-touch-icon", sizes: "180x180", href: appleTouchIcon },
  { rel: "icon", type: "image/png", sizes: "32x32", href: favicon32 },
  { rel: "icon", type: "image/png", sizes: "16x16", href: favicon16 },
  { rel: "shortcut icon", href: faviconIco },
  { rel: "manifest", href: resolveAdminManifestHref("en", import.meta.env.BASE_URL) },
  { rel: "stylesheet", href: globalStyles },
  {
    rel: "preload",
    href: interVariableWoff2,
    as: "font",
    type: "font/woff2",
    crossOrigin: "anonymous",
  },
];

export function Layout({ children }: { children: ReactNode }) {
  const htmlLang = typeof document !== "undefined" && document.documentElement.lang === "zh-CN" ? "zh-CN" : "en";

  return (
    <html lang={htmlLang} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body className="antialiased" suppressHydrationWarning>
        <AppProviders>{children}</AppProviders>
        <Scripts />
      </body>
    </html>
  );
}

export const meta: Route.MetaFunction = () => {
  const appTitle = resolveAdminMetaText("admin.meta.app_title");
  const appDescription = resolveAdminMetaText("admin.meta.app_description");
  return [
    { title: appTitle },
    { name: "description", content: appDescription },
    { property: "og:title", content: appTitle },
    { property: "og:description", content: appDescription },
    {
      name: "keywords",
      content:
        "software development, customer feedback, software, accelerate, code management, release management, project management, work items tracking, agile, scrum, kanban, collaboration",
    },
    { name: "twitter:site", content: "@planepowers" },
  ];
};

export default function Root() {
  return (
    <div className="min-h-screen bg-canvas">
      <Outlet />
    </div>
  );
}

export function HydrateFallback() {
  // The prerendered shell cannot know the browser's theme or translated spinner label.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return <div className="relative flex h-screen w-full items-center justify-center">{mounted && <LogoSpinner />}</div>;
}

export function ErrorBoundary({ error: _error }: Route.ErrorBoundaryProps) {
  const { t } = useTranslation();

  return (
    <div>
      <p>{t("admin.common.something_went_wrong")}</p>
    </div>
  );
}
