/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import { useTranslation } from "@plane/i18n";
import { ProductUpdatesFallback } from "@/components/global/product-updates/fallback";
import { useInstance } from "@/hooks/store/use-instance";

export const ProductUpdatesChangelog = observer(function ProductUpdatesChangelog() {
  const { t } = useTranslation();
  // store hooks
  const { config } = useInstance();
  // derived values
  const changeLogUrl = config?.instance_changelog_url;

  return (
    <ProductUpdatesFallback
      description={
        changeLogUrl
          ? t("web_shell.global.product_updates.changelog_available")
          : t("web_shell.global.product_updates.not_bundled")
      }
      changelogUrl={changeLogUrl}
    />
  );
});
