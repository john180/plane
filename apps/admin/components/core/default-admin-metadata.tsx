/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect } from "react";
import { useInRouterContext, useLocation } from "react-router";
import { useTranslation } from "@plane/i18n";
import { syncDefaultAdminMetadata } from "@/helpers/app-metadata.helper";

function DefaultAdminMetadataSync({ routeKey }: { routeKey: string }) {
  const { t, currentLocale } = useTranslation();

  useEffect(() => {
    syncDefaultAdminMetadata(document, t, { language: currentLocale, baseUrl: import.meta.env.BASE_URL });
  }, [t, currentLocale, routeKey]);

  return null;
}

function RouteAwareDefaultAdminMetadata() {
  const location = useLocation();
  return <DefaultAdminMetadataSync routeKey={`${location.pathname}${location.search}`} />;
}

export function DefaultAdminMetadata() {
  const inRouter = useInRouterContext();
  return inRouter ? <RouteAwareDefaultAdminMetadata /> : <DefaultAdminMetadataSync routeKey="" />;
}
