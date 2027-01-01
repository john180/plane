/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { Banner } from "@makeplane/propel/components/banner";
import { useTranslation } from "@plane/i18n";
// helpers
import type { TAuthErrorInfo } from "@/helpers/authentication.helper";

type TAuthBanner = {
  bannerData: TAuthErrorInfo | undefined;
  handleBannerData?: (bannerData: TAuthErrorInfo | undefined) => void;
};

export function AuthBanner(props: TAuthBanner) {
  const { bannerData, handleBannerData } = props;
  const { t } = useTranslation();

  if (!bannerData) return <></>;
  return (
    <Banner
      placement="inline"
      variant="info"
      description={bannerData.message}
      dismissLabel={t("close")}
      onDismiss={() => handleBannerData?.(undefined)}
    />
  );
}
