/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { E_PASSWORD_STRENGTH } from "@plane/constants";
import { translate } from "@plane/i18n";

export interface StrengthInfo {
  message: string;
  textColor: string;
  activeFragments: number;
}

type TranslateFn = (key: string, params?: Record<string, unknown>) => string;

/**
 * Get strength information including message, color, and active fragments
 */
export const getStrengthInfo = (strength: E_PASSWORD_STRENGTH, t: TranslateFn = translate): StrengthInfo => {
  switch (strength) {
    case E_PASSWORD_STRENGTH.EMPTY:
      return {
        message: t("blocks.auth.password.strength.empty"),
        textColor: "text-primary",
        activeFragments: 0,
      };
    case E_PASSWORD_STRENGTH.LENGTH_NOT_VALID:
      return {
        message: t("blocks.auth.password.strength.too_short"),
        textColor: "text-danger-primary",
        activeFragments: 1,
      };
    case E_PASSWORD_STRENGTH.STRENGTH_NOT_VALID:
      return {
        message: t("blocks.auth.password.strength.weak"),
        textColor: "text-orange-500",
        activeFragments: 2,
      };
    case E_PASSWORD_STRENGTH.STRENGTH_VALID:
      return {
        message: t("blocks.auth.password.strength.strong"),
        textColor: "text-success-primary",
        activeFragments: 3,
      };
    default:
      return {
        message: t("blocks.auth.password.strength.empty"),
        textColor: "text-primary",
        activeFragments: 0,
      };
  }
};

/**
 * Get fragment color based on position and active state
 */
export const getFragmentColor = (fragmentIndex: number, activeFragments: number): string => {
  if (fragmentIndex >= activeFragments) {
    return "bg-layer-1";
  }

  switch (activeFragments) {
    case 1:
      return "bg-danger-primary";
    case 2:
      return "bg-orange-500";
    case 3:
      return "bg-success-primary";
    default:
      return "bg-layer-1";
  }
};
