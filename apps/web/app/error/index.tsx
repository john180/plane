/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useTranslation } from "@plane/i18n";
// components
import { PageHead } from "@/components/core/page-title";
// hooks
import { useAppRouter } from "@/hooks/use-app-router";
// layouts
import { DevErrorComponent } from "./dev";
import { ProdErrorComponent } from "./prod";

const handleReload = () => window.location.reload();

export function CustomErrorComponent({ error }: { error: unknown }) {
  const { t } = useTranslation();
  // router
  const router = useAppRouter();

  const handleGoHome = () => router.push("/");

  return (
    <>
      <PageHead title={t("web_shell.app.error_title")} />
      {import.meta.env.DEV ? (
        <DevErrorComponent error={error} onGoHome={handleGoHome} onReload={handleReload} />
      ) : (
        <ProdErrorComponent onGoHome={handleGoHome} onReload={handleReload} />
      )}
    </>
  );
}
