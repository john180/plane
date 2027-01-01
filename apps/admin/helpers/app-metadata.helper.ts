/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { i18nInstance } from "@plane/i18n";
import { resolveAdminMetaWithTranslator } from "./app-metadata.core";
import type { TAdminMetaKey } from "./app-metadata.core";

export * from "./app-metadata.core";

export function resolveAdminMetaText(
  key: TAdminMetaKey,
  t: (k: string) => string = (k) => i18nInstance.t(k),
  hasKey: (k: string) => boolean = (k) => i18nInstance.exists(k)
): string {
  return resolveAdminMetaWithTranslator(key, t, hasKey);
}
