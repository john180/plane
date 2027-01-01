/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

export function computeProgressPercentage(completed: number, total: number): number {
  const percentage = Math.round((completed / total) * 100);
  return Number.isNaN(percentage) ? 0 : percentage;
}
