/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { IProjectView, IWorkspaceView } from "@plane/types";
import { EViewAccess } from "@plane/types";

export const getDefaultProjectViewDetailPayload = (
  viewDetails: IProjectView | null | undefined,
  untitledLabel: string
): Partial<IProjectView> => ({
  name: viewDetails ? `${viewDetails?.name} 2` : untitledLabel,
  description: viewDetails ? viewDetails.description : "",
  logo_props: viewDetails ? viewDetails.logo_props : undefined,
  access: viewDetails ? viewDetails.access : EViewAccess.PUBLIC,
});

export const getDefaultWorkspaceViewDetailPayload = (
  viewDetails: IWorkspaceView | null | undefined,
  untitledLabel: string
): Partial<IWorkspaceView> => ({
  name: viewDetails ? `${viewDetails?.name} 2` : untitledLabel,
  description: viewDetails ? viewDetails.description : "",
  access: viewDetails ? viewDetails.access : EViewAccess.PUBLIC,
});
