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
import { useInstance } from "@/hooks/store";
import { useDocumentTitle } from "@/hooks/use-document-title";
// local imports
import { GeneralConfigurationForm } from "./form";
// types
import type { Route } from "./+types/page";

function GeneralPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("admin.meta.general_title"));
  const { instance, instanceAdmins } = useInstance();

  return (
    <PageWrapper
      header={{
        title: t("admin.general.title"),
        description: t("admin.general.description"),
      }}
    >
      {instance && instanceAdmins && <GeneralConfigurationForm instance={instance} instanceAdmins={instanceAdmins} />}
    </PageWrapper>
  );
}

export const meta: Route.MetaFunction = () => [{ title: resolveAdminMetaText("admin.meta.general_title") }];

export default observer(GeneralPage);
