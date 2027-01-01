/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useTranslation } from "@plane/i18n";
import { useState } from "react";
// plane imports
import { Button } from "@makeplane/propel/components/button";
import {
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogHeading,
  DialogMain,
  DialogTitle,
} from "@makeplane/propel/components/dialog";
import { InputField } from "@makeplane/propel/components/input-field";
import { InstanceService } from "@plane/services";
import { resolveTestEmailErrorKey } from "./test-email-error";

type Props = {
  isOpen: boolean;
  handleClose: () => void;
};

enum ESendEmailSteps {
  SEND_EMAIL = "SEND_EMAIL",
  SUCCESS = "SUCCESS",
  FAILED = "FAILED",
}

const instanceService = new InstanceService();

export function SendTestEmailModal(props: Props) {
  const { t } = useTranslation();
  const { isOpen, handleClose } = props;

  // state
  const [receiverEmail, setReceiverEmail] = useState("");
  const [sendEmailStep, setSendEmailStep] = useState<ESendEmailSteps>(ESendEmailSteps.SEND_EMAIL);
  const [isLoading, setIsLoading] = useState(false);
  const [errorKey, setErrorKey] = useState("");

  // reset state
  const resetState = () => {
    setReceiverEmail("");
    setSendEmailStep(ESendEmailSteps.SEND_EMAIL);
    setIsLoading(false);
    setErrorKey("");
  };

  const handleSubmit = async (e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
    e.preventDefault();

    setIsLoading(true);
    await instanceService
      .sendTestEmail(receiverEmail)
      .then(() => {
        setSendEmailStep(ESendEmailSteps.SUCCESS);
        return;
      })
      .catch((err) => {
        setErrorKey(resolveTestEmailErrorKey(err));
        setSendEmailStep(ESendEmailSteps.FAILED);
      })
      .finally(() => {
        setIsLoading(false);
      });
  };

  return (
    <Dialog
      open={isOpen}
      // The legacy Headless UI dialog closed on outside click and Escape (critic C2): keep both.
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
      // Reset once the close animation has finished so the content does not flip while fading out.
      onOpenChangeComplete={(open) => {
        if (!open) resetState();
      }}
    >
      <DialogContent size="md">
        <DialogMain>
          <DialogHeader>
            <DialogHeading>
              <DialogTitle>
                {sendEmailStep === ESendEmailSteps.SEND_EMAIL
                  ? t("admin.email.test_modal.title_send")
                  : sendEmailStep === ESendEmailSteps.SUCCESS
                    ? t("admin.email.test_modal.title_success")
                    : t("admin.email.test_modal.title_failed")}
              </DialogTitle>
            </DialogHeading>
          </DialogHeader>
          <DialogBody>
            {sendEmailStep === ESendEmailSteps.SEND_EMAIL && (
              <InputField
                id="receiver_email"
                type="email"
                size="lg"
                orientation="vertical"
                label={t("admin.email.test_modal.receiver_email_label")}
                value={receiverEmail}
                onChange={(e) => setReceiverEmail(e.target.value)}
                placeholder={t("aria_labels.admin.receiver_email")}
                autoComplete="email"
                tabIndex={0}
              />
            )}
            {sendEmailStep === ESendEmailSteps.SUCCESS && (
              <div className="flex flex-col gap-y-4 text-body-xs-regular">
                <p>{t("admin.email.test_modal.success_sent", { email: receiverEmail })}</p>
                <p>{t("admin.email.test_modal.success_recheck")}</p>
              </div>
            )}
            {sendEmailStep === ESendEmailSteps.FAILED && (
              <div className="text-body-xs-regular">{t(errorKey || "admin.email.test_modal.send_failed_fallback")}</div>
            )}
          </DialogBody>
        </DialogMain>
        <DialogActions>
          <Button
            variant="secondary"
            size="md"
            stretch="auto"
            onClick={handleClose}
            tabIndex={0}
            label={sendEmailStep === ESendEmailSteps.SEND_EMAIL ? t("admin.common.cancel") : t("admin.common.close")}
          />
          {sendEmailStep === ESendEmailSteps.SEND_EMAIL && (
            <Button
              variant="primary"
              size="md"
              stretch="auto"
              loading={isLoading}
              onClick={handleSubmit}
              tabIndex={0}
              label={isLoading ? t("admin.email.test_modal.sending_button") : t("admin.email.test_modal.send_button")}
            />
          )}
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
