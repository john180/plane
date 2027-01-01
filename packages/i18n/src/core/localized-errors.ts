/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TTranslationKeys } from "../types";
import { i18nInstance } from "./instance";

function coerceTranslationResult(key: string, value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return key;
}

/**
 * Store error state whose `message` resolves dynamically against the active locale
 * while preserving the protocol `status` code, stable `messageKey`, and optional `data`.
 *
 * Implemented as a class instance (rather than a plain object) so MobX `observable`
 * does not convert the `message` getter into a cached computed value.
 */
export class LocalizedErrorState<TData = undefined> {
  readonly status: string;
  readonly messageKey: TTranslationKeys;
  readonly data?: TData;

  constructor(status: string, messageKey: TTranslationKeys, data?: TData) {
    this.status = status;
    this.messageKey = messageKey;
    if (data !== undefined) {
      this.data = data;
    }
  }

  get message(): string {
    return coerceTranslationResult(this.messageKey, i18nInstance.t(this.messageKey));
  }
}

export function createLocalizedErrorState<TData = undefined>(
  status: string,
  messageKey: TTranslationKeys,
  data?: TData
): LocalizedErrorState<TData> {
  return new LocalizedErrorState(status, messageKey, data);
}

const DRAG_DROP_HTTP_STATUS_KEYS: Record<number, TTranslationKeys> = {
  403: "shared_errors.drag_and_drop.permission_denied",
  404: "shared_errors.drag_and_drop.not_found",
  429: "shared_errors.drag_and_drop.rate_limited",
};

type TDragDropErrorLike = {
  status?: unknown;
  response?: {
    status?: unknown;
  };
};

/**
 * Resolves a drag-and-drop error into a stable translation key.
 * Known structured HTTP status codes map to specific user-facing messages;
 * unknown errors (including raw backend `detail` strings) fall back safely.
 */
export function resolveDragDropErrorKey(err: unknown): TTranslationKeys {
  if (err && typeof err === "object") {
    const errorObj = err as TDragDropErrorLike;
    const status =
      typeof errorObj.status === "number"
        ? errorObj.status
        : typeof errorObj.response?.status === "number"
          ? errorObj.response.status
          : undefined;
    if (status !== undefined && status in DRAG_DROP_HTTP_STATUS_KEYS) {
      return DRAG_DROP_HTTP_STATUS_KEYS[status];
    }
  }
  return "shared_errors.drag_and_drop.action_failed";
}

export function resolveDragDropErrorMessage(err: unknown, t: (key: TTranslationKeys) => string): string {
  return t(resolveDragDropErrorKey(err));
}
