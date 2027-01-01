/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { EmptyStateDetailed } from "@plane/blocks/empty-state";
import { useTranslation } from "@plane/i18n";

type TProductUpdatesFallbackProps = {
  description: string;
  changelogUrl?: string;
};

export function ProductUpdatesFallback(props: TProductUpdatesFallbackProps) {
  const { description, changelogUrl } = props;
  const { t } = useTranslation();

  return (
    <div className="py-8">
      <EmptyStateDetailed
        assetKey="changelog"
        description={description}
        align="center"
        actions={
          changelogUrl
            ? [
                {
                  label: t("web_shell.global.product_updates.open_changelog"),
                  variant: "primary",
                  onClick: () => window.open(changelogUrl, "_blank", "noopener,noreferrer"),
                },
              ]
            : undefined
        }
      />
    </div>
  );
}
