/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useState } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "@plane/i18n";
// ui
import { ConfirmDialog } from "@plane/blocks/dialog";
import { setToast } from "@plane/blocks/toast";
// helpers
import { resolveLocalizedErrorMessage } from "@/helpers/localized-error.helper";
// hooks
import { useInstance } from "@/hooks/store/use-instance";
import { useUser } from "@/hooks/store/user";
import { useAppRouter } from "@/hooks/use-app-router";

type Props = {
  isOpen: boolean;
  onClose: () => void;
};

export const DeactivateAccountModal = observer(function DeactivateAccountModal(props: Props) {
  const router = useAppRouter();
  const { isOpen, onClose } = props;
  // hooks
  const { t, currentLocale } = useTranslation();
  const { config: instanceConfig } = useInstance();
  const { deactivateAccount, signOut } = useUser();

  // states
  const [isDeactivating, setIsDeactivating] = useState(false);

  const isSelfManaged = instanceConfig?.is_self_managed === true;
  const descriptionKey = isSelfManaged
    ? "deactivate_your_account_self_managed_description"
    : "deactivate_your_account_description";

  const handleClose = () => {
    setIsDeactivating(false);
    onClose();
  };

  const handleDeleteAccount = async () => {
    setIsDeactivating(true);

    await deactivateAccount()
      .then(() => {
        setToast({
          type: "success",
          title: t("success"),
          message: t("management.account.deactivate.toasts.success"),
        });
        signOut();
        router.push("/");
        handleClose();
        return;
      })
      .catch((err: any) => {
        setToast({
          type: "error",
          title: t("error"),
          message: resolveLocalizedErrorMessage(err?.error, t("something_went_wrong_please_try_again"), currentLocale),
        });
      })
      .finally(() => setIsDeactivating(false));
  };

  return (
    <ConfirmDialog
      isOpen={isOpen}
      handleClose={handleClose}
      handleSubmit={handleDeleteAccount}
      isSubmitting={isDeactivating}
      title={t("deactivate_your_account")}
      content={t(descriptionKey)}
      primaryButtonText={{ loading: t("deactivating"), default: t("confirm") }}
      secondaryButtonText={t("cancel")}
    />
  );
});
