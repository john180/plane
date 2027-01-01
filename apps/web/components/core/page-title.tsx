/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect, useId, useRef } from "react";
import { useInRouterContext, useLocation } from "react-router";
import { useTranslation } from "@plane/i18n";
import { registerPageHeadTitle, syncDefaultAppMetadata, unregisterPageHeadTitle } from "@/helpers/app-metadata.helper";

type PageHeadTitleProps = {
  title?: string;
  description?: string;
};

function DefaultAppMetadataSync({ routeKey }: { routeKey: string }) {
  const { t, currentLocale } = useTranslation();

  useEffect(() => {
    syncDefaultAppMetadata(document, t, { language: currentLocale });
  }, [t, currentLocale, routeKey]);

  return null;
}

function RouteAwareDefaultAppMetadata() {
  const location = useLocation();
  return <DefaultAppMetadataSync routeKey={`${location.pathname}${location.search}`} />;
}

export function DefaultAppMetadata() {
  const inRouter = useInRouterContext();
  return inRouter ? <RouteAwareDefaultAppMetadata /> : <DefaultAppMetadataSync routeKey="" />;
}

export function PageHead(props: PageHeadTitleProps) {
  const { title } = props;
  const { t } = useTranslation();
  const entryId = useId();
  const latestTranslateRef = useRef(t);

  useEffect(() => {
    latestTranslateRef.current = t;
    registerPageHeadTitle(entryId, title, document, t);
  }, [entryId, title, t]);

  useEffect(
    () => () => {
      unregisterPageHeadTitle(entryId, document, latestTranslateRef.current);
    },
    [entryId]
  );

  return null;
}
