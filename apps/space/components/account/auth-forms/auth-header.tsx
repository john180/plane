/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useTranslation } from "@plane/i18n";
import type { TTranslationKeys } from "@plane/i18n";
// helpers
import { EAuthModes } from "@/types/auth";

type TAuthHeader = {
  authMode: EAuthModes;
};

type TAuthHeaderKeys = {
  headerKey: TTranslationKeys;
  subHeaderKey: TTranslationKeys;
};

type TAuthHeaderDetails = {
  [mode in EAuthModes]: TAuthHeaderKeys;
};

const TITLE_KEYS: TAuthHeaderDetails = {
  [EAuthModes.SIGN_IN]: {
    headerKey: "space.auth.header.sign_in.title",
    subHeaderKey: "space.auth.header.sign_in.subtitle",
  },
  [EAuthModes.SIGN_UP]: {
    headerKey: "space.auth.header.sign_up.title",
    subHeaderKey: "space.auth.header.sign_up.subtitle",
  },
};

export function AuthHeader(props: TAuthHeader) {
  const { authMode } = props;
  const { t } = useTranslation();

  const getHeaderSubHeader = (mode: EAuthModes | null): TAuthHeaderKeys => {
    if (mode) {
      return TITLE_KEYS[mode];
    }

    return {
      headerKey: "space.auth.header.default.title",
      subHeaderKey: "space.auth.header.default.subtitle",
    };
  };

  const { headerKey, subHeaderKey } = getHeaderSubHeader(authMode);

  return (
    <>
      <div className="flex flex-col gap-1">
        <span className="text-h4-semibold text-primary">{t(headerKey)}</span>
        <span className="text-h4-semibold text-placeholder">{t(subHeaderKey)}</span>
      </div>
    </>
  );
}
