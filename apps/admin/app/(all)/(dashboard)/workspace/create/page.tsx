/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import { useTranslation } from "@plane/i18n";
// components
import { PageWrapper } from "@/components/common/page-wrapper";
// helpers
import { resolveAdminMetaText } from "@/helpers/app-metadata.helper";
// hooks
import { useDocumentTitle } from "@/hooks/use-document-title";
// types
import type { Route } from "./+types/page";
// local
import { WorkspaceCreateForm } from "./form";

const WorkspaceCreatePage = observer(function WorkspaceCreatePage(_props: Route.ComponentProps) {
  const { t } = useTranslation();
  useDocumentTitle(t("admin.meta.workspace_create_title"));

  return (
    <PageWrapper
      header={{
        title: t("admin.workspace.create.title"),
        description: t("admin.workspace.create.description"),
      }}
    >
      <WorkspaceCreateForm />
    </PageWrapper>
  );
});

export const meta: Route.MetaFunction = () => [{ title: resolveAdminMetaText("admin.meta.workspace_create_title") }];

export default WorkspaceCreatePage;
