/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { WEBSITE_URL } from "@plane/constants";
import { useTranslation } from "@plane/i18n";

type Props = {
  isSignUp?: boolean;
};

export function TermsAndConditions(props: Props) {
  const { isSignUp = false } = props;
  const { t } = useTranslation();
  if (!WEBSITE_URL) return null;

  const legalUrl = WEBSITE_URL.replace(/\/$/, "");

  return (
    <span className="flex items-center justify-center py-6">
      <p className="text-center text-body-xs-regular whitespace-pre-line text-secondary">
        {isSignUp ? t("space.auth.terms.sign_up_prefix") : t("space.auth.terms.sign_in_prefix")}
        {" \n"}
        <a href={`${legalUrl}/legals/terms-and-conditions`} target="_blank" rel="noopener noreferrer">
          <span className="text-body-xs-medium underline hover:cursor-pointer">{t("auth.terms.terms_of_service")}</span>
        </a>
        {t("auth.terms.and")}
        <a href={`${legalUrl}/legals/privacy-policy`} target="_blank" rel="noopener noreferrer">
          <span className="text-body-xs-medium underline hover:cursor-pointer">{t("auth.terms.privacy_policy")}</span>
        </a>
        {t("auth.terms.end")}
      </p>
    </span>
  );
}
