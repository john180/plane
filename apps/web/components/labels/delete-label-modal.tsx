/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useState } from "react";
import { observer } from "mobx-react";
import { useParams } from "next/navigation";
// types
import { setToast } from "@plane/blocks/toast";
import { useTranslation } from "@plane/i18n";
import type { IIssueLabel } from "@plane/types";
// ui
import { ConfirmDialog } from "@plane/blocks/dialog";
// helpers
import { resolveLocalizedErrorMessage } from "@/helpers/localized-error.helper";
// hooks
import { useLabel } from "@/hooks/store/use-label";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  data: IIssueLabel | null;
};

export const DeleteLabelModal = observer(function DeleteLabelModal(props: Props) {
  const { isOpen, onClose, data } = props;
  // router
  const { workspaceSlug, projectId } = useParams();
  // store hooks
  const { deleteLabel } = useLabel();
  // states
  const [isDeleteLoading, setIsDeleteLoading] = useState(false);
  const { t, currentLocale } = useTranslation();

  const handleClose = () => {
    onClose();
    setIsDeleteLoading(false);
  };

  const handleDeletion = async () => {
    if (!workspaceSlug || !projectId || !data) return;

    setIsDeleteLoading(true);

    try {
      await deleteLabel(workspaceSlug.toString(), projectId.toString(), data.id);
      handleClose();
    } catch (err) {
      setIsDeleteLoading(false);
      const rawError = err && typeof err === "object" && "error" in err ? err.error : undefined;
      setToast({
        type: "error",
        title: t("error"),
        message: resolveLocalizedErrorMessage(rawError, t("management.labels.delete.error"), currentLocale),
      });
    }
  };

  return (
    <ConfirmDialog
      handleClose={handleClose}
      handleSubmit={handleDeletion}
      isSubmitting={isDeleteLoading}
      isOpen={isOpen}
      title={t("management.labels.delete.title")}
      content={<>{t("management.labels.delete.confirm_description", { name: data?.name ?? "" })}</>}
    />
  );
});
