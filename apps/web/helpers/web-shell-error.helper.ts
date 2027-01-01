/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

export type TErrorWithStatus = {
  status?: number;
  response?: {
    status?: number;
  };
};

export function getRealtimePageErrorMessage(errorCode: string | undefined, t: (key: string) => string): string {
  switch (errorCode) {
    case "page_locked":
      return t("web_shell.pages.realtime.page_locked_error");
    case "page_archived":
      return t("web_shell.pages.realtime.page_archived_error");
    case "content_too_large":
      return t("web_shell.pages.realtime.content_too_large_error");
    default:
      return t("web_shell.pages.realtime.generic_error");
  }
}

export function getGptAssistantErrorMessage(err: unknown, t: (key: string) => string): string {
  const errorObj = err as TErrorWithStatus | null | undefined;
  const status = errorObj?.status ?? errorObj?.response?.status;
  if (status === 429) {
    return t("web_shell.gpt_assistant.rate_limit_error");
  }
  return t("web_shell.gpt_assistant.generic_error");
}
