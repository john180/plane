/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect } from "react";
import { observer } from "mobx-react";
import { Outlet } from "react-router";
import type { ShouldRevalidateFunctionArgs } from "react-router";
import useSWR from "swr";
import { getSpaceMeta, useTranslation } from "@plane/i18n";
// components
import { LogoSpinner } from "@/components/common/logo-spinner";
import { PoweredBy } from "@/components/common/powered-by";
import { SomethingWentWrongError } from "@/components/issues/issue-layouts/error";
import { IssuesNavbarRoot } from "@/components/issues/navbar";
// helpers
import { getClientLocale, resolveRequestLocale, syncDocumentMeta } from "@/helpers/meta.helper";
// hooks
import { PageNotFound } from "@/components/ui/not-found";
import { usePublish, usePublishList } from "@/hooks/store/publish";
import { useIssueFilter } from "@/hooks/store/use-issue-filter";
import type { Route } from "./+types/layout";

// i18n-ignore: product brand name
const DEFAULT_TITLE = "Plane";

interface IssueMetadata {
  name?: string;
  description?: string;
  cover_image?: string;
}

const getLocalCoverImage = (coverImage?: string) =>
  coverImage && coverImage.startsWith("/") && !coverImage.startsWith("//") ? coverImage : undefined;

// Loader function runs on the server and fetches metadata
export async function loader({ params, request }: Route.LoaderArgs) {
  const { anchor } = params;
  const locale = resolveRequestLocale(request);

  // Validate anchor before using in request (only allow alphanumeric, -, _)
  const ANCHOR_REGEX = /^[a-zA-Z0-9_-]+$/;
  if (!ANCHOR_REGEX.test(anchor)) {
    return { metadata: null, locale };
  }

  try {
    const response = await fetch(`${process.env.VITE_API_BASE_URL}/api/public/anchor/${anchor}/meta/`, {
      cache: "no-store",
    });

    if (!response.ok) {
      return { metadata: null, locale };
    }

    const metadata: IssueMetadata = await response.json();
    return { metadata, locale };
  } catch (error) {
    console.error("Error fetching issue metadata:", error);
    return { metadata: null, locale };
  }
}

// Meta function uses the loader data to generate metadata
export function meta({ loaderData }: Route.MetaArgs) {
  const metadata = loaderData?.metadata;
  const locale = loaderData?.locale ?? getClientLocale();
  const { board_description: defaultDescription } = getSpaceMeta(locale);

  const title = metadata?.name || DEFAULT_TITLE;
  const description = metadata?.description || defaultDescription;
  const coverImage = getLocalCoverImage(metadata?.cover_image);

  const metaTags = [
    { title },
    { name: "description", content: description },
    // OpenGraph metadata
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    // Twitter metadata
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
  ];

  // Add images if cover image exists
  if (coverImage) {
    metaTags.push(
      { property: "og:image", content: coverImage },
      { property: "og:image:width", content: "800" },
      { property: "og:image:height", content: "600" },
      { property: "og:image:alt", content: title },
      { name: "twitter:image", content: coverImage }
    );
  }

  return metaTags;
}

// Prevent loader from re-running on anchor param changes
export function shouldRevalidate({ currentParams, nextParams }: ShouldRevalidateFunctionArgs) {
  return currentParams.anchor !== nextParams.anchor;
}

function IssuesLayout(props: Route.ComponentProps) {
  const { anchor } = props.params;
  const { t, currentLocale } = useTranslation();
  const hasCustomDescription = Boolean(props.loaderData?.metadata?.description);
  // store hooks
  const { fetchPublishSettings } = usePublishList();
  const publishSettings = usePublish(anchor);
  const { updateLayoutOptions } = useIssueFilter();

  useEffect(() => {
    if (!hasCustomDescription) {
      syncDocumentMeta({
        description: t("space.meta.board_description"),
      });
    }
  }, [currentLocale, hasCustomDescription, t]);
  // fetch publish settings
  const { error } = useSWR(
    anchor ? `PUBLISH_SETTINGS_${anchor}` : null,
    anchor
      ? async () => {
          const response = await fetchPublishSettings(anchor);
          if (response.view_props) {
            updateLayoutOptions({
              list: !!response.view_props.list,
              kanban: !!response.view_props.kanban,
              calendar: !!response.view_props.calendar,
              gantt: !!response.view_props.gantt,
              spreadsheet: !!response.view_props.spreadsheet,
            });
          }
        }
      : null
  );

  if (!publishSettings && !error) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-surface-1">
        <LogoSpinner />
      </div>
    );
  }

  if (error?.status === 404) return <PageNotFound />;

  if (error) return <SomethingWentWrongError />;

  return (
    <>
      <div className="relative flex h-screen min-h-[500px] w-screen flex-col overflow-hidden">
        <div className="relative flex h-[60px] shrink-0 items-center border-b border-subtle-1 bg-surface-1 select-none">
          <IssuesNavbarRoot publishSettings={publishSettings} />
        </div>
        <div className="relative size-full overflow-hidden bg-surface-1">
          <Outlet />
        </div>
      </div>
      <PoweredBy />
    </>
  );
}

export default observer(IssuesLayout);
