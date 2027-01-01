/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import enSpace from "../locales/en/space.json";
import zhCNSpace from "../locales/zh-CN/space.json";
import type { TLanguage } from "../types";

export type TSpaceMeta = {
  title: string;
  description: string;
  board_description: string;
};

const SPACE_META_BY_LOCALE: Record<TLanguage, TSpaceMeta> = {
  en: enSpace.space.meta,
  "zh-CN": zhCNSpace.space.meta,
};

export function getSpaceMeta(locale: TLanguage): TSpaceMeta {
  return SPACE_META_BY_LOCALE[locale] ?? SPACE_META_BY_LOCALE.en;
}
