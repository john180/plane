/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// plane imports
import type { TOAuthConfigs } from "@plane/types";
// types
import type { EAuthModes } from "@/types/auth";

export const useExtendedOAuthConfig = (_authMode: EAuthModes): TOAuthConfigs => ({
  isOAuthEnabled: false,
  oAuthOptions: [],
});
