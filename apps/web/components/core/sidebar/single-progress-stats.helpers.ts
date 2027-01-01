/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

export function computeProgressPercentage(completed: number, total: number): number {
  if (!Number.isFinite(total) || total <= 0) return 0;
  const percentage = Math.round((completed / total) * 100);
  return Number.isFinite(percentage) ? percentage : 0;
}
