/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { ReactNode } from "react";
import Link from "next/link";
// plane imports
import { SUPPORT_EMAIL } from "@plane/constants";
import type { TTranslationKeys, TTranslationStore } from "@plane/i18n";

export enum EPageTypes {
  PUBLIC = "PUBLIC",
  NON_AUTHENTICATED = "NON_AUTHENTICATED",
  SET_PASSWORD = "SET_PASSWORD",
  ONBOARDING = "ONBOARDING",
  AUTHENTICATED = "AUTHENTICATED",
}

export enum EAuthModes {
  SIGN_IN = "SIGN_IN",
  SIGN_UP = "SIGN_UP",
}

export enum EAuthSteps {
  EMAIL = "EMAIL",
  PASSWORD = "PASSWORD",
  UNIQUE_CODE = "UNIQUE_CODE",
}

export enum EErrorAlertType {
  BANNER_ALERT = "BANNER_ALERT",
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
  MAGIC_LINK_LOGIN_DISABLED = "5016",
  BOT_USER_LOGIN_FORBIDDEN = "5017",
  PASSWORD_LOGIN_DISABLED = "5018",
  USER_ACCOUNT_DEACTIVATED = "5019",
  // Password strength
  INVALID_PASSWORD = "5020",
  PASSWORD_TOO_WEAK = "5021",
  SMTP_NOT_CONFIGURED = "5025",
  // Sign Up
  USER_ALREADY_EXIST = "5030",
  AUTHENTICATION_FAILED_SIGN_UP = "5035",
  REQUIRED_EMAIL_PASSWORD_SIGN_UP = "5040",
  INVALID_EMAIL_SIGN_UP = "5045",
  INVALID_EMAIL_MAGIC_SIGN_UP = "5050",
  MAGIC_SIGN_UP_EMAIL_CODE_REQUIRED = "5055",
  // Sign In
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
  ADMIN_USER_DEACTIVATED = "5190",
  // Rate limit
  RATE_LIMIT_EXCEEDED = "5900",
}

export type TAuthErrorInfo = {
  type: EErrorAlertType;
  code: EAuthenticationErrorCodes;
  title: string;
  message: ReactNode;
};

type TTranslate = TTranslationStore["t"];

/**
 * Carries the current page's next_path over to another auth screen, so moving
 * between sign-in and sign-up keeps the page to return to once signed in
 * (an invite link, with its token, for one).
 */
export const withNextPath = (href: string): string => {
  if (typeof window === "undefined") return href;
  const nextPath = new URLSearchParams(window.location.search).get("next_path");
  if (!nextPath) return href;
  return `${href}${href.includes("?") ? "&" : "?"}next_path=${encodeURIComponent(nextPath)}`;
};
const BANNER_ALERT_ERROR_CODES = new Set<EAuthenticationErrorCodes>([
  EAuthenticationErrorCodes.INSTANCE_NOT_CONFIGURED,
  EAuthenticationErrorCodes.INVALID_EMAIL,
  EAuthenticationErrorCodes.EMAIL_REQUIRED,
  EAuthenticationErrorCodes.SIGNUP_DISABLED,
  EAuthenticationErrorCodes.MAGIC_LINK_LOGIN_DISABLED,
  EAuthenticationErrorCodes.PASSWORD_LOGIN_DISABLED,
  EAuthenticationErrorCodes.BOT_USER_LOGIN_FORBIDDEN,
  EAuthenticationErrorCodes.USER_ACCOUNT_DEACTIVATED,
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
  EAuthenticationErrorCodes.MISSING_PASSWORD,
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
  EAuthenticationErrorCodes.ADMIN_USER_DEACTIVATED,
  EAuthenticationErrorCodes.RATE_LIMIT_EXCEEDED,
  EAuthenticationErrorCodes.PASSWORD_TOO_WEAK,
]);

const linkedErrorCodes: Partial<
  Record<
    EAuthenticationErrorCodes,
    {
      href: (email?: string) => string;
      prefixKey: TTranslationKeys;
      linkKey: TTranslationKeys;
      suffixKey: TTranslationKeys;
    }
  >
> = {
  [EAuthenticationErrorCodes.USER_ALREADY_EXIST]: {
    href: (email = undefined) => withNextPath(`/sign-in${email ? `?email=${encodeURIComponent(email)}` : ""}`),
    prefixKey: "auth.errors.5030.message.prefix",
    linkKey: "auth.errors.5030.message.link",
    suffixKey: "auth.errors.5030.message.suffix",
  },
  [EAuthenticationErrorCodes.USER_DOES_NOT_EXIST]: {
    href: (email = undefined) => withNextPath(`/${email ? `?email=${encodeURIComponent(email)}` : ""}`),
    prefixKey: "auth.errors.5060.message.prefix",
    linkKey: "auth.errors.5060.message.link",
    suffixKey: "auth.errors.5060.message.suffix",
  },
  [EAuthenticationErrorCodes.ADMIN_USER_ALREADY_EXIST]: {
    href: () => `/admin`,
    prefixKey: "auth.errors.5180.message.prefix",
    linkKey: "auth.errors.5180.message.link",
    suffixKey: "auth.errors.5180.message.suffix",
  },
  [EAuthenticationErrorCodes.ADMIN_USER_DOES_NOT_EXIST]: {
    href: () => `/admin`,
    prefixKey: "auth.errors.5185.message.prefix",
    linkKey: "auth.errors.5185.message.link",
    suffixKey: "auth.errors.5185.message.suffix",
  },
};

const translateWithFallback = (
  t: TTranslate,
  key: TTranslationKeys,
  fallbackKey: TTranslationKeys,
  params?: Record<string, unknown>
): string => {
  const translated = t(key, params);
  return translated && translated !== key ? translated : t(fallbackKey);
};

const getAuthErrorTitle = (errorCode: EAuthenticationErrorCodes, t: TTranslate): string => {
  if (errorCode === EAuthenticationErrorCodes.PASSWORD_SIGN_IN_LIMITED) {
    return "";
  }
  return translateWithFallback(t, `auth.errors.${errorCode}.title` as TTranslationKeys, "auth.errors.default.title");
};

const getSimpleAuthErrorMessage = (errorCode: EAuthenticationErrorCodes, t: TTranslate): string => {
  if (errorCode === EAuthenticationErrorCodes.PASSWORD_SIGN_IN_LIMITED) {
    return translateWithFallback(t, "auth.common.password.errors.too_many_wrong", "auth.errors.default.message");
  }

  if (errorCode === EAuthenticationErrorCodes.USER_ACCOUNT_DEACTIVATED) {
    const contact = SUPPORT_EMAIL || t("auth.errors.contact.administrator");
    return translateWithFallback(t, "auth.errors.5019.message", "auth.errors.default.message", {
      contact,
    });
  }

  return translateWithFallback(
    t,
    `auth.errors.${errorCode}.message` as TTranslationKeys,
    "auth.errors.default.message"
  );
};

const getLinkedAuthErrorMessage = (errorCode: EAuthenticationErrorCodes, email: string | undefined, t: TTranslate) => {
  const linkedErrorCode = linkedErrorCodes[errorCode];
  if (!linkedErrorCode) return undefined;

  return (
    <div>
      {t(linkedErrorCode.prefixKey)}
      <Link
        className="font-medium underline underline-offset-4 transition-all hover:font-bold"
        href={linkedErrorCode.href(email)}
      >
        {t(linkedErrorCode.linkKey)}
      </Link>
      {t(linkedErrorCode.suffixKey)}
    </div>
  );
};

export const authErrorHandler = (
  errorCode: EAuthenticationErrorCodes | string | undefined,
  email: string | undefined,
  t: TTranslate
): TAuthErrorInfo | undefined => {
  if (errorCode && BANNER_ALERT_ERROR_CODES.has(errorCode as EAuthenticationErrorCodes)) {
    const knownCode = errorCode as EAuthenticationErrorCodes;
    return {
      type: EErrorAlertType.BANNER_ALERT,
      code: knownCode,
      title: getAuthErrorTitle(knownCode, t),
      message: getLinkedAuthErrorMessage(knownCode, email, t) || getSimpleAuthErrorMessage(knownCode, t),
    };
  }

  return undefined;
};

export const getLocalizedAuthToastErrorMessage = (error: unknown, t: TTranslate, fallbackKey: string): string => {
  const errObj = error as {
    error_code?: string | number;
    data?: { error_code?: string | number };
    response?: { data?: { error_code?: string | number } };
  } | null;

  const rawCode = errObj?.data?.error_code ?? errObj?.response?.data?.error_code ?? errObj?.error_code;

  if (rawCode !== undefined && rawCode !== null) {
    const errorCode = String(rawCode) as EAuthenticationErrorCodes;
    if (BANNER_ALERT_ERROR_CODES.has(errorCode)) {
      const linked = linkedErrorCodes[errorCode];
      if (linked) {
        return `${t(linked.prefixKey)}${t(linked.linkKey)}${t(linked.suffixKey)}`;
      }
      return getSimpleAuthErrorMessage(errorCode, t);
    }
  }

  return t(fallbackKey);
};

export const passwordErrors = [
  EAuthenticationErrorCodes.PASSWORD_TOO_WEAK,
  EAuthenticationErrorCodes.INVALID_NEW_PASSWORD,
];
