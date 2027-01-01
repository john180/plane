/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import Link from "next/link";
// plane packages
import type { TAdminAuthErrorInfo } from "@plane/constants";
import { SUPPORT_EMAIL, EAdminAuthErrorCodes, WEB_BASE_URL } from "@plane/constants";
import { i18nInstance, useTranslation } from "@plane/i18n";

export enum EErrorAlertType {
  BANNER_ALERT = "BANNER_ALERT",
  INLINE_FIRST_NAME = "INLINE_FIRST_NAME",
  INLINE_EMAIL = "INLINE_EMAIL",
  INLINE_PASSWORD = "INLINE_PASSWORD",
  INLINE_EMAIL_CODE = "INLINE_EMAIL_CODE",
}

function PasswordSignInLimitedMessage() {
  const { t } = useTranslation();
  return (
    <div>
      {t("auth.common.password.errors.too_many_wrong")}&nbsp;
      <a
        className="font-medium underline underline-offset-4 transition-all hover:font-bold"
        href={`${WEB_BASE_URL}/accounts/forgot-password`}
      >
        {t("auth.common.forgot_password")}
      </a>
    </div>
  );
}

function LinkedAdminAuthMessage(props: { prefixKey: string; linkKey: string; suffixKey: string }) {
  const { prefixKey, linkKey, suffixKey } = props;
  const { t } = useTranslation();
  return (
    <div>
      {t(prefixKey)}&nbsp;
      <Link className="font-medium underline underline-offset-4 transition-all hover:font-bold" href={`/admin`}>
        {t(linkKey)}
      </Link>
      &nbsp;{t(suffixKey)}
    </div>
  );
}

function TranslatedAuthMessage(props: { messageKey: string; params?: Record<string, unknown> }) {
  const { messageKey, params } = props;
  const { t } = useTranslation();
  return <>{t(messageKey, params)}</>;
}

function DeactivatedAdminMessage() {
  const { t } = useTranslation();
  const contact = SUPPORT_EMAIL ? SUPPORT_EMAIL : t("admin.auth.errors.admin_user_deactivated.administrator");
  return <>{t("admin.auth.errors.admin_user_deactivated.message", { contact })}</>;
}

const errorCodeMessages: {
  [key in EAdminAuthErrorCodes]: { titleKey?: string; message: (email?: string) => React.ReactNode };
} = {
  [EAdminAuthErrorCodes.PASSWORD_SIGN_IN_LIMITED]: {
    message: () => <PasswordSignInLimitedMessage />,
  },
  // admin
  [EAdminAuthErrorCodes.ADMIN_ALREADY_EXIST]: {
    titleKey: "admin.auth.errors.admin_already_exist.title",
    message: () => <TranslatedAuthMessage messageKey="admin.auth.errors.admin_already_exist.message" />,
  },
  [EAdminAuthErrorCodes.REQUIRED_ADMIN_EMAIL_PASSWORD_FIRST_NAME]: {
    titleKey: "admin.auth.errors.required_admin_email_password_first_name.title",
    message: () => (
      <TranslatedAuthMessage messageKey="admin.auth.errors.required_admin_email_password_first_name.message" />
    ),
  },
  [EAdminAuthErrorCodes.INVALID_ADMIN_EMAIL]: {
    titleKey: "admin.auth.errors.invalid_admin_email.title",
    message: () => <TranslatedAuthMessage messageKey="admin.auth.errors.invalid_admin_email.message" />,
  },
  [EAdminAuthErrorCodes.INVALID_ADMIN_PASSWORD]: {
    titleKey: "admin.auth.errors.invalid_admin_password.title",
    message: () => <TranslatedAuthMessage messageKey="admin.auth.errors.invalid_admin_password.message" />,
  },
  [EAdminAuthErrorCodes.REQUIRED_ADMIN_EMAIL_PASSWORD]: {
    titleKey: "admin.auth.errors.required_admin_email_password.title",
    message: () => <TranslatedAuthMessage messageKey="admin.auth.errors.required_admin_email_password.message" />,
  },
  [EAdminAuthErrorCodes.ADMIN_AUTHENTICATION_FAILED]: {
    titleKey: "admin.auth.errors.admin_authentication_failed.title",
    message: () => <TranslatedAuthMessage messageKey="admin.auth.errors.admin_authentication_failed.message" />,
  },
  [EAdminAuthErrorCodes.ADMIN_USER_ALREADY_EXIST]: {
    titleKey: "admin.auth.errors.admin_user_already_exist.title",
    message: () => (
      <LinkedAdminAuthMessage
        prefixKey="admin.auth.errors.admin_user_already_exist.prefix"
        linkKey="admin.auth.errors.admin_user_already_exist.link"
        suffixKey="admin.auth.errors.admin_user_already_exist.suffix"
      />
    ),
  },
  [EAdminAuthErrorCodes.ADMIN_USER_DOES_NOT_EXIST]: {
    titleKey: "admin.auth.errors.admin_user_does_not_exist.title",
    message: () => (
      <LinkedAdminAuthMessage
        prefixKey="admin.auth.errors.admin_user_does_not_exist.prefix"
        linkKey="admin.auth.errors.admin_user_does_not_exist.link"
        suffixKey="admin.auth.errors.admin_user_does_not_exist.suffix"
      />
    ),
  },
  [EAdminAuthErrorCodes.ADMIN_USER_DEACTIVATED]: {
    titleKey: "admin.auth.errors.admin_user_deactivated.title",
    message: () => <DeactivatedAdminMessage />,
  },
};

export const authErrorHandler = (errorCode: EAdminAuthErrorCodes, email?: string): TAdminAuthErrorInfo | undefined => {
  const bannerAlertErrorCodes = [
    EAdminAuthErrorCodes.PASSWORD_SIGN_IN_LIMITED,
    EAdminAuthErrorCodes.ADMIN_ALREADY_EXIST,
    EAdminAuthErrorCodes.REQUIRED_ADMIN_EMAIL_PASSWORD_FIRST_NAME,
    EAdminAuthErrorCodes.INVALID_ADMIN_EMAIL,
    EAdminAuthErrorCodes.INVALID_ADMIN_PASSWORD,
    EAdminAuthErrorCodes.REQUIRED_ADMIN_EMAIL_PASSWORD,
    EAdminAuthErrorCodes.ADMIN_AUTHENTICATION_FAILED,
    EAdminAuthErrorCodes.ADMIN_USER_ALREADY_EXIST,
    EAdminAuthErrorCodes.ADMIN_USER_DOES_NOT_EXIST,
    EAdminAuthErrorCodes.ADMIN_USER_DEACTIVATED,
  ];

  if (bannerAlertErrorCodes.includes(errorCode)) {
    const config = errorCodeMessages[errorCode];
    return {
      type: EErrorAlertType.BANNER_ALERT,
      code: errorCode,
      title: config?.titleKey ? i18nInstance.t(config.titleKey) : i18nInstance.t("admin.common.error"),
      message: config?.message(email) || <TranslatedAuthMessage messageKey="admin.common.something_went_wrong_retry" />,
    };
  }

  return undefined;
};
