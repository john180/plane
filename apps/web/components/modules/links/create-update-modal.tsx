/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
// plane types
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
import { setToast } from "@plane/blocks/toast";
import type { ILinkDetails, ModuleLink } from "@plane/types";
import { useTranslation } from "@plane/i18n";
// helpers
import { getLinkUrlFieldError, resolveModuleLinkErrorMessage } from "@/helpers/module-quick-add-error.helper";

type Props = {
  createLink: (formData: ModuleLink) => Promise<void>;
  data?: ILinkDetails | null;
  isOpen: boolean;
  handleClose: () => void;
  updateLink: (formData: ModuleLink, linkId: string) => Promise<void>;
};

const defaultValues: ModuleLink = {
  title: "",
  url: "",
};

export function CreateUpdateModuleLinkModal(props: Props) {
  const { isOpen, handleClose, createLink, updateLink, data } = props;
  const { t, currentLocale } = useTranslation();
  // form info
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    control,
    reset,
  } = useForm<ModuleLink>({
    defaultValues,
  });

  const onClose = () => {
    handleClose();
  };

  const handleFormSubmit = async (formData: ModuleLink) => {
    const parsedUrl = formData.url.startsWith("http") ? formData.url : `http://${formData.url}`;
    const payload = {
      title: formData.title,
      url: parsedUrl,
    };

    try {
      if (!data) {
        await createLink(payload);
        setToast({
          type: "success",
          title: t("common.success"),
          message: t("module.links.toasts.created"),
        });
      } else {
        await updateLink(payload, data.id);
        setToast({
          type: "success",
          title: t("common.success"),
          message: t("module.links.toasts.updated"),
        });
      }
      onClose();
    } catch (error: any) {
      setToast({
        type: "error",
        title: t("common.error.label"),
        message: resolveModuleLinkErrorMessage(error, t, currentLocale, t("common.error.message")),
      });
    }
  };

  useEffect(() => {
    reset({
      ...defaultValues,
      ...data,
    });
  }, [data, isOpen, reset]);

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent size="md">
        <form onSubmit={(e) => void handleSubmit(handleFormSubmit)(e)} className="flex min-h-0 flex-1 flex-col">
          <DialogMain>
            <DialogHeader>
              <DialogHeading>
                <DialogTitle>
                  {data ? t("module.links.modal.update_title") : t("module.links.modal.add_title")}
                </DialogTitle>
              </DialogHeading>
            </DialogHeader>
            <DialogBody tabIndex={0}>
              <div className="flex flex-col gap-4">
                <Controller
                  control={control}
                  name="url"
                  rules={{
                    required: t("link.modal.url.required"),
                  }}
                  render={({ field: { value, onChange, ref } }) => (
                    <InputField
                      id="url"
                      type="text"
                      size="lg"
                      orientation="vertical"
                      label={t("link.modal.url.text")}
                      value={value}
                      onChange={onChange}
                      ref={ref}
                      error={getLinkUrlFieldError(errors.url, t)}
                      placeholder={t("link.modal.url.placeholder")}
                    />
                  )}
                />
                <Controller
                  control={control}
                  name="title"
                  render={({ field: { value, onChange, ref } }) => (
                    <InputField
                      id="title"
                      type="text"
                      size="lg"
                      orientation="vertical"
                      label={t("link.modal.title.text")}
                      description={t("common.optional")}
                      value={value}
                      onChange={onChange}
                      ref={ref}
                      error={errors.title?.message}
                      placeholder={t("link.modal.title.placeholder")}
                    />
                  )}
                />
              </div>
            </DialogBody>
          </DialogMain>
          <DialogActions>
            <Button variant="secondary" size="md" stretch="auto" onClick={onClose} label={t("common.cancel")} />
            <Button
              variant="primary"
              size="md"
              stretch="auto"
              type="submit"
              loading={isSubmitting}
              label={
                data
                  ? isSubmitting
                    ? t("module.links.modal.updating")
                    : t("common.update_link")
                  : isSubmitting
                    ? t("module.links.modal.adding")
                    : t("common.add_link")
              }
            />
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
