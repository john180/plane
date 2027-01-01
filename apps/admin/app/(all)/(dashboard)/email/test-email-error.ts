/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

export const TEST_EMAIL_FALLBACK_ERROR_KEY = "admin.email.test_modal.send_failed_fallback" as const;

const TEST_EMAIL_ERROR_KEY_MAP = new Map<string, string>([
  ["receiver email is required", "admin.email.test_modal.errors.receiver_email_required"],
  ["invalid email header", "admin.email.test_modal.errors.invalid_email_header"],
  ["invalid credentials provided", "admin.email.test_modal.errors.invalid_credentials"],
  ["could not connect with the smtp server", "admin.email.test_modal.errors.smtp_connect_error"],
  ["from address is invalid", "admin.email.test_modal.errors.invalid_from_address"],
  ["smtp server disconnected unexpectedly", "admin.email.test_modal.errors.smtp_disconnected"],
  ["all recipient addresses were refused", "admin.email.test_modal.errors.recipients_refused"],
  ["timeout error while trying to connect to the smtp server", "admin.email.test_modal.errors.smtp_timeout"],
  ["network connection error. please check your internet connection", "admin.email.test_modal.errors.network_error"],
  ["could not send email. please check your configuration", "admin.email.test_modal.errors.send_failed_check_config"],
]);

function extractRawErrorMessage(err: unknown): string | undefined {
  if (typeof err !== "object" || err === null) return undefined;

  if ("error" in err && typeof (err as { error?: unknown }).error === "string") {
    return (err as { error: string }).error;
  }

  if ("data" in err) {
    const nested = extractRawErrorMessage((err as { data?: unknown }).data);
    if (nested) return nested;
  }

  if ("response" in err) {
    const nested = extractRawErrorMessage((err as { response?: unknown }).response);
    if (nested) return nested;
  }

  return undefined;
}

/**
 * Maps known backend SMTP test errors to localized i18n keys so raw English
 * or potentially sensitive backend details are never echoed directly to users.
 */
export function resolveTestEmailErrorKey(err: unknown): string {
  const rawError = extractRawErrorMessage(err);

  if (!rawError) return TEST_EMAIL_FALLBACK_ERROR_KEY;

  const normalized = rawError.trim().replace(/\.+$/, "").toLowerCase();
  const exactMatch = TEST_EMAIL_ERROR_KEY_MAP.get(normalized);
  if (exactMatch) return exactMatch;

  if (normalized.includes("receiver email") || normalized.includes("recipient email is required")) {
    return "admin.email.test_modal.errors.receiver_email_required";
  }
  if (normalized.includes("invalid credentials") || normalized.includes("authentication failed")) {
    return "admin.email.test_modal.errors.invalid_credentials";
  }
  if (
    (normalized.includes("timeout") || normalized.includes("timed out")) &&
    (normalized.includes("smtp") || normalized.includes("connect"))
  ) {
    return "admin.email.test_modal.errors.smtp_timeout";
  }
  if (normalized.includes("smtp") && normalized.includes("disconnected")) {
    return "admin.email.test_modal.errors.smtp_disconnected";
  }
  if (normalized.includes("from address is invalid") || normalized.includes("sender refused")) {
    return "admin.email.test_modal.errors.invalid_from_address";
  }
  if (normalized.includes("recipient") && normalized.includes("refused")) {
    return "admin.email.test_modal.errors.recipients_refused";
  }
  if (normalized.includes("invalid email header") || normalized.includes("bad header")) {
    return "admin.email.test_modal.errors.invalid_email_header";
  }
  if (normalized.includes("network connection error") || normalized.includes("internet connection")) {
    return "admin.email.test_modal.errors.network_error";
  }
  if (normalized.includes("could not connect") && normalized.includes("smtp")) {
    return "admin.email.test_modal.errors.smtp_connect_error";
  }

  return TEST_EMAIL_FALLBACK_ERROR_KEY;
}
