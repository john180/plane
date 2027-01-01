/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { Link } from "react-router";
// helpers
import { SUPPORT_EMAIL, WEB_BASE_URL } from "@plane/constants";
import type { TTranslationKeys, TTranslationStore } from "@plane/i18n";
import { useTranslation } from "@plane/i18n";

export enum EPageTypes {
  INIT = "INIT",
  PUBLIC = "PUBLIC",
  NON_AUTHENTICATED = "NON_AUTHENTICATED",
  ONBOARDING = "ONBOARDING",
  AUTHENTICATED = "AUTHENTICATED",
}

export enum EErrorAlertType {
  BANNER_ALERT = "BANNER_ALERT",
  TOAST_ALERT = "TOAST_ALERT",
  INLINE_FIRST_NAME = "INLINE_FIRST_NAME",
  INLINE_EMAIL = "INLINE_EMAIL",
  INLINE_PASSWORD = "INLINE_PASSWORD",
  INLINE_EMAIL_CODE = "INLINE_EMAIL_CODE",
}

export enum EAuthenticationErrorCodes {
  // Global
  INSTANCE_NOT_CONFIGURED = "5000",
  INVALID_EMAIL = "5005",
  EMAIL_REQUIRED = "5010",
  SIGNUP_DISABLED = "5015",
  // Password strength
  INVALID_PASSWORD = "5020",
  SMTP_NOT_CONFIGURED = "5025",
  // Sign Up
  USER_ALREADY_EXIST = "5030",
  AUTHENTICATION_FAILED_SIGN_UP = "5035",
  REQUIRED_EMAIL_PASSWORD_SIGN_UP = "5040",
  INVALID_EMAIL_SIGN_UP = "5045",
  INVALID_EMAIL_MAGIC_SIGN_UP = "5050",
  MAGIC_SIGN_UP_EMAIL_CODE_REQUIRED = "5055",
  // Sign In
  BOT_USER_LOGIN_FORBIDDEN = "5017",
  USER_ACCOUNT_DEACTIVATED = "5019",
  USER_DOES_NOT_EXIST = "5060",
  AUTHENTICATION_FAILED_SIGN_IN = "5065",
  PASSWORD_SIGN_IN_LIMITED = "5066",
  REQUIRED_EMAIL_PASSWORD_SIGN_IN = "5070",
  INVALID_EMAIL_SIGN_IN = "5075",
  INVALID_EMAIL_MAGIC_SIGN_IN = "5080",
  MAGIC_SIGN_IN_EMAIL_CODE_REQUIRED = "5085",
  // Both Sign in and Sign up for magic
  INVALID_MAGIC_CODE_SIGN_IN = "5090",
  INVALID_MAGIC_CODE_SIGN_UP = "5092",
  EXPIRED_MAGIC_CODE_SIGN_IN = "5095",
  EXPIRED_MAGIC_CODE_SIGN_UP = "5097",
  EMAIL_CODE_ATTEMPT_EXHAUSTED_SIGN_IN = "5100",
  EMAIL_CODE_ATTEMPT_EXHAUSTED_SIGN_UP = "5102",
  // Oauth
  OAUTH_NOT_CONFIGURED = "5104",
  GOOGLE_NOT_CONFIGURED = "5105",
  GITHUB_NOT_CONFIGURED = "5110",
  GITLAB_NOT_CONFIGURED = "5111",
  GOOGLE_OAUTH_PROVIDER_ERROR = "5115",
  GITHUB_OAUTH_PROVIDER_ERROR = "5120",
  GITLAB_OAUTH_PROVIDER_ERROR = "5121",
  // Reset Password
  INVALID_PASSWORD_TOKEN = "5125",
  EXPIRED_PASSWORD_TOKEN = "5130",
  // Change password
  INCORRECT_OLD_PASSWORD = "5135",
  MISSING_PASSWORD = "5138",
  INVALID_NEW_PASSWORD = "5140",
  // set password
  PASSWORD_ALREADY_SET = "5145",
  // Admin
  ADMIN_ALREADY_EXIST = "5150",
  REQUIRED_ADMIN_EMAIL_PASSWORD_FIRST_NAME = "5155",
  INVALID_ADMIN_EMAIL = "5160",
  INVALID_ADMIN_PASSWORD = "5165",
  REQUIRED_ADMIN_EMAIL_PASSWORD = "5170",
  ADMIN_AUTHENTICATION_FAILED = "5175",
  ADMIN_USER_ALREADY_EXIST = "5180",
  ADMIN_USER_DOES_NOT_EXIST = "5185",
  // Rate limit
  RATE_LIMIT_EXCEEDED = "5900",
}

export type TAuthErrorInfo = {
  type: EErrorAlertType;
  code: EAuthenticationErrorCodes | string;
  title: string;
  message: React.ReactNode;
};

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

type TTranslate = TTranslationStore["t"];

const translateWithFallback = (
  t: TTranslate,
  key: TTranslationKeys,
  fallbackKey: TTranslationKeys,
  params?: Record<string, unknown>
): string => {
  const translated = t(key, params);
  return translated && translated !== key ? translated : t(fallbackKey);
};

const LINKED_ERROR_CONFIG: Partial<
  Record<
    EAuthenticationErrorCodes,
    {
      to: (email?: string) => string;
      prefixKey: TTranslationKeys;
      linkKey: TTranslationKeys;
      suffixKey: TTranslationKeys;
    }
  >
> = {
  [EAuthenticationErrorCodes.USER_ALREADY_EXIST]: {
    to: (email) => `/sign-in${email ? `?email=${encodeURIComponent(email)}` : ""}`,
    prefixKey: "auth.errors.5030.message.prefix",
    linkKey: "auth.errors.5030.message.link",
    suffixKey: "auth.errors.5030.message.suffix",
  },
  [EAuthenticationErrorCodes.USER_DOES_NOT_EXIST]: {
    to: (email) => `/${email ? `?email=${encodeURIComponent(email)}` : ""}`,
    prefixKey: "auth.errors.5060.message.prefix",
    linkKey: "auth.errors.5060.message.link",
    suffixKey: "auth.errors.5060.message.suffix",
  },
  [EAuthenticationErrorCodes.ADMIN_USER_ALREADY_EXIST]: {
    to: () => "/admin",
    prefixKey: "auth.errors.5180.message.prefix",
    linkKey: "auth.errors.5180.message.link",
    suffixKey: "auth.errors.5180.message.suffix",
  },
  [EAuthenticationErrorCodes.ADMIN_USER_DOES_NOT_EXIST]: {
    to: () => "/admin",
    prefixKey: "auth.errors.5185.message.prefix",
    linkKey: "auth.errors.5185.message.link",
    suffixKey: "auth.errors.5185.message.suffix",
  },
};

const getAuthErrorTitle = (errorCode: EAuthenticationErrorCodes, t: TTranslate): string => {
  if (errorCode === EAuthenticationErrorCodes.PASSWORD_SIGN_IN_LIMITED) {
    return "";
  }
  if (errorCode === EAuthenticationErrorCodes.RATE_LIMIT_EXCEEDED) {
    return translateWithFallback(t, "auth.common.errors.too_many_attempts", "auth.errors.default.title");
  }
  return translateWithFallback(t, `auth.errors.${errorCode}.title` as TTranslationKeys, "auth.errors.default.title");
};

const getAuthErrorMessage = (
  errorCode: EAuthenticationErrorCodes,
  email: string | undefined,
  t: TTranslate
): React.ReactNode => {
  if (errorCode === EAuthenticationErrorCodes.PASSWORD_SIGN_IN_LIMITED) {
    return <PasswordSignInLimitedMessage />;
  }

  const linkedConfig = LINKED_ERROR_CONFIG[errorCode];
  if (linkedConfig) {
    return (
      <div>
        {t(linkedConfig.prefixKey)}
        <Link
          className="font-medium underline underline-offset-4 transition-all hover:font-bold"
          to={linkedConfig.to(email)}
        >
          {t(linkedConfig.linkKey)}
        </Link>
        {t(linkedConfig.suffixKey)}
      </div>
    );
  }

  if (errorCode === EAuthenticationErrorCodes.USER_ACCOUNT_DEACTIVATED) {
    const contact = SUPPORT_EMAIL || t("auth.errors.contact.administrator");
    return t("auth.errors.5019.message", { contact });
  }

  return translateWithFallback(
    t,
    `auth.errors.${errorCode}.message` as TTranslationKeys,
    "auth.errors.default.message"
  );
};

export const authErrorHandler = (
  errorCode: EAuthenticationErrorCodes | string | undefined,
  email: string | undefined,
  t: TTranslate
): TAuthErrorInfo => {
  const bannerAlertErrorCodes = [
    EAuthenticationErrorCodes.INSTANCE_NOT_CONFIGURED,
    EAuthenticationErrorCodes.INVALID_EMAIL,
    EAuthenticationErrorCodes.EMAIL_REQUIRED,
    EAuthenticationErrorCodes.SIGNUP_DISABLED,
    EAuthenticationErrorCodes.INVALID_PASSWORD,
    EAuthenticationErrorCodes.SMTP_NOT_CONFIGURED,
    EAuthenticationErrorCodes.USER_ALREADY_EXIST,
    EAuthenticationErrorCodes.AUTHENTICATION_FAILED_SIGN_UP,
    EAuthenticationErrorCodes.REQUIRED_EMAIL_PASSWORD_SIGN_UP,
    EAuthenticationErrorCodes.INVALID_EMAIL_SIGN_UP,
    EAuthenticationErrorCodes.INVALID_EMAIL_MAGIC_SIGN_UP,
    EAuthenticationErrorCodes.MAGIC_SIGN_UP_EMAIL_CODE_REQUIRED,
    EAuthenticationErrorCodes.USER_DOES_NOT_EXIST,
    EAuthenticationErrorCodes.AUTHENTICATION_FAILED_SIGN_IN,
    EAuthenticationErrorCodes.PASSWORD_SIGN_IN_LIMITED,
    EAuthenticationErrorCodes.REQUIRED_EMAIL_PASSWORD_SIGN_IN,
    EAuthenticationErrorCodes.INVALID_EMAIL_SIGN_IN,
    EAuthenticationErrorCodes.INVALID_EMAIL_MAGIC_SIGN_IN,
    EAuthenticationErrorCodes.MAGIC_SIGN_IN_EMAIL_CODE_REQUIRED,
    EAuthenticationErrorCodes.INVALID_MAGIC_CODE_SIGN_IN,
    EAuthenticationErrorCodes.INVALID_MAGIC_CODE_SIGN_UP,
    EAuthenticationErrorCodes.EXPIRED_MAGIC_CODE_SIGN_IN,
    EAuthenticationErrorCodes.EXPIRED_MAGIC_CODE_SIGN_UP,
    EAuthenticationErrorCodes.EMAIL_CODE_ATTEMPT_EXHAUSTED_SIGN_IN,
    EAuthenticationErrorCodes.EMAIL_CODE_ATTEMPT_EXHAUSTED_SIGN_UP,
    EAuthenticationErrorCodes.OAUTH_NOT_CONFIGURED,
    EAuthenticationErrorCodes.GOOGLE_NOT_CONFIGURED,
    EAuthenticationErrorCodes.GITHUB_NOT_CONFIGURED,
    EAuthenticationErrorCodes.GITLAB_NOT_CONFIGURED,
    EAuthenticationErrorCodes.GOOGLE_OAUTH_PROVIDER_ERROR,
    EAuthenticationErrorCodes.GITHUB_OAUTH_PROVIDER_ERROR,
    EAuthenticationErrorCodes.GITLAB_OAUTH_PROVIDER_ERROR,
    EAuthenticationErrorCodes.INVALID_PASSWORD_TOKEN,
    EAuthenticationErrorCodes.EXPIRED_PASSWORD_TOKEN,
    EAuthenticationErrorCodes.INCORRECT_OLD_PASSWORD,
    EAuthenticationErrorCodes.INVALID_NEW_PASSWORD,
    EAuthenticationErrorCodes.PASSWORD_ALREADY_SET,
    EAuthenticationErrorCodes.ADMIN_ALREADY_EXIST,
    EAuthenticationErrorCodes.REQUIRED_ADMIN_EMAIL_PASSWORD_FIRST_NAME,
    EAuthenticationErrorCodes.INVALID_ADMIN_EMAIL,
    EAuthenticationErrorCodes.INVALID_ADMIN_PASSWORD,
    EAuthenticationErrorCodes.REQUIRED_ADMIN_EMAIL_PASSWORD,
    EAuthenticationErrorCodes.ADMIN_AUTHENTICATION_FAILED,
    EAuthenticationErrorCodes.ADMIN_USER_ALREADY_EXIST,
    EAuthenticationErrorCodes.ADMIN_USER_DOES_NOT_EXIST,
    EAuthenticationErrorCodes.BOT_USER_LOGIN_FORBIDDEN,
    EAuthenticationErrorCodes.USER_ACCOUNT_DEACTIVATED,
    EAuthenticationErrorCodes.RATE_LIMIT_EXCEEDED,
  ];

  if (errorCode && bannerAlertErrorCodes.includes(errorCode as EAuthenticationErrorCodes)) {
    const knownCode = errorCode as EAuthenticationErrorCodes;
    return {
      type: EErrorAlertType.BANNER_ALERT,
      code: knownCode,
      title: getAuthErrorTitle(knownCode, t),
      message: getAuthErrorMessage(knownCode, email, t),
    };
  }

  return {
    type: EErrorAlertType.BANNER_ALERT,
    code: errorCode || "default",
    title: t("auth.errors.default.title"),
    message: t("auth.errors.default.message"),
  };
};
