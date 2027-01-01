/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TIssue } from "@plane/types";

export const buildDraftIssuePayload = (
  changesMade: Partial<TIssue>,
  projectId: string,
  untitledLabel: string
): Partial<TIssue> & { name: string; project_id: string } => ({
  ...changesMade,
  name: changesMade?.name && changesMade?.name?.trim() !== "" ? changesMade.name?.trim() : untitledLabel,
  project_id: projectId,
});
