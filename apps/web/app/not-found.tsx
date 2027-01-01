/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { i18nInstance, useTranslation } from "@plane/i18n";
import Link from "next/link";
// ui
import { Button } from "@makeplane/propel/components/button";
import { EmptyStateDetailed } from "@plane/blocks/empty-state";
// components
import { PageHead } from "@/components/core/page-title";
import { resolveMetaTranslation, resolveWebMetaFallback } from "@/helpers/app-metadata.helper";
// types
import type { Route } from "./+types/not-found";

export const meta: Route.MetaFunction = () => [
  {
    title: resolveMetaTranslation(
      (key) => i18nInstance.t(key),
      "web_shell.app.not_found_title",
      resolveWebMetaFallback("web_shell.app.not_found_title"),
      (key) => i18nInstance.exists(key)
    ),
  },
  { name: "robots", content: "noindex, nofollow" },
];

function PageNotFound() {
  const { t } = useTranslation();
  return (
    <div className="h-screen w-full overflow-hidden bg-surface-1 p-4">
      <PageHead title={t("web_shell.app.not_found_title")} />
      <EmptyStateDetailed
        align="center"
        assetKey="error-404"
        assetClassName="size-40"
        title={t("common.errors.not_found.title")}
        description={t("common.errors.not_found.description")}
        customButton={
          <Button
            variant="primary"
            size="lg"
            stretch="auto"
            label={t("common.go_to_home")}
            nativeButton={false}
            render={<Link href="/" />}
          />
        }
      />
    </div>
  );
}

export default PageNotFound;
