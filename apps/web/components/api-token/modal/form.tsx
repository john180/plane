/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useState } from "react";
import { add } from "date-fns";
import { Controller, useForm } from "react-hook-form";
import { Button } from "@makeplane/propel/components/button";
import {
  DialogActions,
  DialogBody,
  DialogHeader,
  DialogHeading,
  DialogInfo,
  DialogMain,
  DialogTitle,
} from "@makeplane/propel/components/dialog";
import { InputField } from "@makeplane/propel/components/input-field";
import { SelectField } from "@makeplane/propel/components/select-field";
import { Switch } from "@makeplane/propel/components/switch";
import { TextAreaField } from "@makeplane/propel/components/text-area-field";
import { CalendarOutline } from "@makeplane/propel/icons";
import { DateSelect } from "@plane/blocks/property-select";
import { setToast } from "@plane/blocks/toast";
import { createFormError, resolveFormErrorMessage, useTranslation } from "@plane/i18n";
import type { IApiToken } from "@plane/types";
import { renderFormattedDate, renderFormattedTime } from "@plane/utils";
// hooks
import { useUserProfile } from "@/hooks/store/user";
// helpers
type Props = {
  handleClose: () => void;
  neverExpires: boolean;
  toggleNeverExpires: () => void;
  onSubmit: (data: Partial<IApiToken>) => Promise<void>;
};

const EXPIRY_DATE_OPTIONS = [
  {
    key: "1_week",
    i18n_label: "management.api_tokens.expiry.one_week",
    value: { weeks: 1 },
  },
  {
    key: "1_month",
    i18n_label: "management.api_tokens.expiry.one_month",
    value: { months: 1 },
  },
  {
    key: "3_months",
    i18n_label: "management.api_tokens.expiry.three_months",
    value: { months: 3 },
  },
  {
    key: "1_year",
    i18n_label: "management.api_tokens.expiry.one_year",
    value: { years: 1 },
  },
];

const defaultValues: Partial<IApiToken> = {
  label: "",
  description: "",
  expired_at: null,
};

const getExpiryDate = (val: string): Date | null | undefined => {
  const today = new Date();
  const dateToAdd = EXPIRY_DATE_OPTIONS.find((option) => option.key === val)?.value;
  if (dateToAdd) return add(today, dateToAdd);
  return null;
};

const getFormattedDate = (date: Date): Date => {
  const now = new Date();
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  return add(date, { hours, minutes, seconds });
};

export function CreateApiTokenForm(props: Props) {
  const { handleClose, neverExpires, toggleNeverExpires, onSubmit } = props;
  // states
  const [customDate, setCustomDate] = useState<Date | null>(null);
  // form
  const {
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
    reset,
    watch,
  } = useForm<IApiToken>({ defaultValues });
  // hooks
  const { t } = useTranslation();
  // store hooks
  const { data: userProfile } = useUserProfile();

  const expirySelectOptions = [
    ...EXPIRY_DATE_OPTIONS.map(({ key, i18n_label }) => ({ value: key, label: t(i18n_label) })),
    { value: "custom", label: t("management.api_tokens.expiry.custom") },
  ];

  const handleFormSubmit = async (data: IApiToken) => {
    // if never expires is toggled off, and the user has not selected a custom date or a predefined date, show an error
    if (!neverExpires && (!data.expired_at || (data.expired_at === "custom" && !customDate)))
      return setToast({
        type: "error",
        title: t("error"),
        message: t("management.api_tokens.expiry.select_error"),
      });

    const payload: Partial<IApiToken> = {
      label: data.label,
      description: data.description,
    };

    // if never expires is toggled on, set expired_at to null
    if (neverExpires) payload.expired_at = null;
    // if never expires is toggled off, and the user has selected a custom date, set expired_at to the custom date
    else if (data.expired_at === "custom") {
      payload.expired_at = customDate && getFormattedDate(customDate).toISOString();
    }
    // if never expires is toggled off, and the user has selected a predefined date, set expired_at to the predefined date
    else {
      const expiryDate = getExpiryDate(data.expired_at ?? "");
      if (expiryDate) payload.expired_at = expiryDate.toISOString();
    }

    await onSubmit(payload).then(() => {
      reset(defaultValues);
      return setCustomDate(null);
    });
  };

  const today = new Date();
  const tomorrow = add(today, { days: 1 });
  const expiredAt = watch("expired_at");
  const expiryDate = getExpiryDate(expiredAt ?? "");
  const customDateFormatted = customDate && getFormattedDate(customDate);

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="flex min-h-0 flex-1 flex-col">
      <DialogMain>
        <DialogHeader>
          <DialogHeading>
            <DialogTitle>{t("workspace_settings.settings.api_tokens.create_token")}</DialogTitle>
          </DialogHeading>
        </DialogHeader>
        <DialogBody tabIndex={0}>
          <div className="space-y-3">
            <Controller
              control={control}
              name="label"
              rules={{
                required: createFormError("title_is_required"),
                maxLength: {
                  value: 255,
                  message: createFormError("title_should_be_less_than_255_characters"),
                },
                validate: (val) => val.trim() !== "" || createFormError("title_is_required"),
              }}
              render={({ field: { value, onChange, ref } }) => (
                <InputField
                  type="text"
                  size="2xl"
                  orientation="vertical"
                  value={value}
                  onChange={onChange}
                  ref={ref}
                  error={resolveFormErrorMessage(errors.label, t)}
                  placeholder={t("title")}
                  aria-label={t("title")}
                />
              )}
            />
            <Controller
              control={control}
              name="description"
              render={({ field: { value, onChange } }) => (
                <TextAreaField
                  size="lg"
                  resize="none"
                  autoResize
                  maxRows={8}
                  value={value}
                  onChange={onChange}
                  error={resolveFormErrorMessage(errors.description, t)}
                  placeholder={t("description")}
                  aria-label={t("description")}
                />
              )}
            />
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Controller
                  control={control}
                  name="expired_at"
                  render={({ field: { onChange, value } }) => (
                    <SelectField<string>
                      name="expired_at"
                      aria-label={t("api_token.modal.set_expiration_date")}
                      size="md"
                      variant="pill"
                      value={value ?? null}
                      onValueChange={(expiry) => {
                        if (expiry) onChange(expiry);
                      }}
                      options={expirySelectOptions}
                      itemToStringLabel={(expiry) =>
                        expiry === "custom"
                          ? t("management.api_tokens.expiry.custom_date")
                          : (expirySelectOptions.find((option) => option.value === expiry)?.label ?? expiry)
                      }
                      icon={<CalendarOutline className="size-3.5 shrink-0" />}
                      placeholder={t("api_token.modal.set_expiration_date")}
                      disabled={neverExpires}
                    />
                  )}
                />
                {expiredAt === "custom" && (
                  <DateSelect
                    value={customDate}
                    onChange={(date) => setCustomDate(date)}
                    minDate={tomorrow}
                    icon={<CalendarOutline />}
                    placeholder={t("common.set_date")}
                    disabled={neverExpires}
                    clearable
                    weekStartsOn={userProfile?.start_of_the_week}
                    variant="pill-md"
                  />
                )}
              </div>
              {!neverExpires && (
                <span className="text-caption-sm-regular text-placeholder">
                  {expiredAt === "custom"
                    ? customDate
                      ? t("management.api_tokens.expiry.expires_at", {
                          date: renderFormattedDate(customDateFormatted ?? ""),
                          time: renderFormattedTime(customDateFormatted ?? ""),
                        })
                      : null
                    : expiredAt
                      ? t("management.api_tokens.expiry.expires_at", {
                          date: renderFormattedDate(expiryDate ?? ""),
                          time: renderFormattedTime(expiryDate ?? ""),
                        })
                      : null}
                </span>
              )}
            </div>
          </div>
        </DialogBody>
      </DialogMain>
      <DialogActions>
        <DialogInfo>
          <label className="flex cursor-pointer items-center gap-1.5">
            <Switch
              size="sm"
              checked={neverExpires}
              onCheckedChange={toggleNeverExpires}
              aria-label={t("workspace_settings.settings.api_tokens.never_expires")}
            />
            <span>{t("workspace_settings.settings.api_tokens.never_expires")}</span>
          </label>
        </DialogInfo>
        <Button variant="secondary" size="sm" stretch="auto" label={t("cancel")} onClick={handleClose} />
        <Button
          variant="primary"
          type="submit"
          size="sm"
          stretch="auto"
          label={
            isSubmitting
              ? t("workspace_settings.settings.api_tokens.generating")
              : t("workspace_settings.settings.api_tokens.generate_token")
          }
          loading={isSubmitting}
        />
      </DialogActions>
    </form>
  );
}
