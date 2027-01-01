/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TDefaultStateKey, TStateGroups } from "@plane/types";

export type TPreviewCardStateInput = {
  group?: TStateGroups;
  id?: string;
  name?: string;
  default_state_key?: TDefaultStateKey | null | undefined;
};

export type TPreviewCardFallbackState = {
  group?: TStateGroups;
  name: string;
  default_state_key?: TDefaultStateKey | null | undefined;
};

/**
 * Resolves the state object passed to `getLocalizedStateName` for `WorkItemPreviewCard`.
 *
 * - Never overwrites an explicit `default_state_key: null` with a cached default key.
 * - Only inherits `fallbackStateDetails.default_state_key` when the incoming payload omitted
 *   `default_state_key` (`undefined`) AND still matches the cached state's `name` (and `group`
 *   when provided), preventing stale cache entries from masking a renamed or custom state.
 */
export function resolvePreviewCardStateDetails(
  stateDetails: TPreviewCardStateInput,
  fallbackStateDetails: TPreviewCardFallbackState | undefined
): { name: string; default_state_key?: TDefaultStateKey | null } | undefined {
  if (!stateDetails.name) {
    return fallbackStateDetails;
  }

  if (stateDetails.default_state_key !== undefined) {
    return {
      name: stateDetails.name,
      default_state_key: stateDetails.default_state_key,
    };
  }

  const canInheritFallbackKey =
    fallbackStateDetails !== undefined &&
    fallbackStateDetails.name === stateDetails.name &&
    (stateDetails.group === undefined || fallbackStateDetails.group === stateDetails.group);

  return {
    name: stateDetails.name,
    default_state_key: canInheritFallbackKey ? (fallbackStateDetails.default_state_key ?? null) : null,
  };
}
