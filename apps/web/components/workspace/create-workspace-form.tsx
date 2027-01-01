/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { Dispatch, SetStateAction } from "react";
import { useEffect, useRef, useState } from "react";
import { observer } from "mobx-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Field } from "@makeplane/propel/components/field";
import { Input, InputGroup } from "@makeplane/propel/components/input";
import { ORGANIZATION_SIZE, RESTRICTED_URLS } from "@plane/constants";
import { useTranslation } from "@plane/i18n";
import { Button } from "@makeplane/propel/components/button";
import { setToast } from "@plane/blocks/toast";
import type { IWorkspace } from "@plane/types";
// ui
import { Select } from "@plane/blocks/select";
import { validateWorkspaceName } from "@plane/utils";
// helpers
import type { TWorkspaceSlugValidationErrorState } from "@/helpers/workspace-slug.helper";
import {
  createWorkspaceSlugValidationError,
  getActiveWorkspaceSlugValidationErrorKey,
  translateWorkspaceNameError,
  translateWorkspaceOrganizationSizeError,
  translateWorkspaceSlugError,
} from "@/helpers/workspace-slug.helper";
// hooks
import { useWorkspace } from "@/hooks/store/use-workspace";
import { useAppRouter } from "@/hooks/use-app-router";
// services
import { WorkspaceService } from "@/services/workspace.service";

type Props = {
  onSubmit?: (res: IWorkspace) => Promise<void>;
  defaultValues: {
    name: string;
    slug: string;
    organization_size: string;
  };
  setDefaultValues: Dispatch<SetStateAction<Pick<IWorkspace, "name" | "slug" | "organization_size">>>;
  secondaryButton?: React.ReactNode;
  primaryButtonText?: {
    loading: string;
    default: string;
  };
};

const workspaceService = new WorkspaceService();

export const CreateWorkspaceForm = observer(function CreateWorkspaceForm(props: Props) {
  const { t } = useTranslation();
  const {
    onSubmit,
    defaultValues,
    setDefaultValues,
    secondaryButton,
    primaryButtonText = {
      loading: "workspace_creation.button.loading",
      default: "workspace_creation.button.default",
    },
  } = props;
  // states
  const [takenSlug, setTakenSlug] = useState<string | null>(null);
  const [slugValidationError, setSlugValidationError] = useState<TWorkspaceSlugValidationErrorState>(null);
  const slugCheckRequestIdRef = useRef(0);
  // router
  const router = useAppRouter();
  // store hooks
  const { createWorkspace } = useWorkspace();
  // form info
  const {
    handleSubmit,
    control,
    setValue,
    getValues,
    formState: { errors, isSubmitting, isValid },
  } = useForm<IWorkspace>({ defaultValues, mode: "onChange" });
  const currentSlug = useWatch({ control, name: "slug" }) ?? "";
  const activeSlugValidationErrorKey = getActiveWorkspaceSlugValidationErrorKey(slugValidationError, currentSlug);
  const invalidSlug = Boolean(activeSlugValidationErrorKey);
  const slugError = Boolean(takenSlug && currentSlug && takenSlug === currentSlug);

  const slugValidationErrorMessage = translateWorkspaceSlugError(
    t,
    activeSlugValidationErrorKey,
    errors.slug?.type,
    errors.slug?.message
  );
  const nameValidationErrorMessage = translateWorkspaceNameError(t, errors.name);
  const organizationSizeValidationErrorMessage = translateWorkspaceOrganizationSizeError(t, errors.organization_size);

  const handleCreateWorkspace = async (formData: IWorkspace) => {
    const requestId = ++slugCheckRequestIdRef.current;
    const checkedSlug = formData.slug;
    try {
      const res = (await workspaceService.workspaceSlugCheck(checkedSlug)) as { status: boolean };
      if (requestId !== slugCheckRequestIdRef.current || getValues("slug") !== checkedSlug) {
        return;
      }
      if (res.status === true && !RESTRICTED_URLS.includes(checkedSlug)) {
        setTakenSlug(null);
        try {
          const workspaceResponse = await createWorkspace(formData);
          setToast({
            type: "success",
            title: t("workspace_creation.toast.success.title"),
            message: t("workspace_creation.toast.success.message"),
          });

          if (onSubmit) await onSubmit(workspaceResponse);
        } catch {
          setToast({
            type: "error",
            title: t("workspace_creation.toast.error.title"),
            message: t("workspace_creation.toast.error.message"),
          });
        }
      } else {
        setTakenSlug(checkedSlug);
      }
    } catch {
      setToast({
        type: "error",
        title: t("workspace_creation.toast.error.title"),
        message: t("workspace_creation.toast.error.message"),
      });
    }
  };

  useEffect(
    () => () => {
      // when the component unmounts set the default values to whatever user typed in
      setDefaultValues(getValues());
    },
    [getValues, setDefaultValues]
  );

  return (
    <form
      className="space-y-6 sm:space-y-9"
      onSubmit={(e) => {
        void handleSubmit(handleCreateWorkspace)(e);
      }}
    >
      <div className="space-y-6 sm:space-y-7">
        <div className="flex flex-col gap-2 text-body-xs-regular">
          <label htmlFor="workspaceName">
            {t("workspace_creation.form.name.label")}
            <span className="ml-0.5 text-danger-primary">*</span>
          </label>
          <div className="flex flex-col gap-1">
            <Controller
              control={control}
              name="name"
              rules={{
                required: "common.errors.required",
                validate: (value) => validateWorkspaceName(value, true),
                maxLength: {
                  value: 80,
                  message: "workspace_creation.errors.validation.name_length",
                },
              }}
              render={({ field: { value, ref, onChange } }) => (
                <Field name="workspaceName" invalid={Boolean(errors.name)}>
                  <InputGroup size="2xl">
                    <Input
                      size="2xl"
                      id="workspaceName"
                      type="text"
                      value={value}
                      onChange={(e) => {
                        const nextSlug = e.target.value.toLocaleLowerCase().trim().replace(/ /g, "-");
                        slugCheckRequestIdRef.current += 1;
                        setTakenSlug(null);
                        setSlugValidationError(createWorkspaceSlugValidationError(nextSlug));
                        onChange(e.target.value);
                        setValue("name", e.target.value);
                        setValue("slug", nextSlug, {
                          shouldValidate: true,
                        });
                      }}
                      ref={ref}
                      placeholder={t("workspace_creation.form.name.placeholder")}
                    />
                  </InputGroup>
                </Field>
              )}
            />
            <span className="text-caption-sm-regular text-danger-primary">{nameValidationErrorMessage}</span>
          </div>
        </div>
        <div className="flex flex-col gap-2 text-body-xs-regular">
          <label htmlFor="workspaceUrl">
            {t("workspace_creation.form.url.label")}
            <span className="ml-0.5 text-danger-primary">*</span>
          </label>
          <Controller
            control={control}
            name="slug"
            rules={{
              required: t("common.errors.required"),
              maxLength: {
                value: 48,
                message: t("workspace_creation.errors.validation.url_length"),
              },
            }}
            render={({ field: { onChange, value, ref } }) => (
              <Field name="workspaceUrl" invalid={invalidSlug || Boolean(errors.slug)}>
                <InputGroup size="2xl">
                  <span className="text-body-md-regular whitespace-nowrap text-secondary">
                    {window && window.location.host}/
                  </span>
                  <Input
                    size="2xl"
                    id="workspaceUrl"
                    type="text"
                    value={value.toLocaleLowerCase().trim().replace(/ /g, "-")}
                    onChange={(e) => {
                      const nextSlug = e.target.value.toLowerCase();
                      slugCheckRequestIdRef.current += 1;
                      setTakenSlug(null);
                      setSlugValidationError(createWorkspaceSlugValidationError(nextSlug));
                      onChange(nextSlug);
                    }}
                    ref={ref}
                    placeholder={t("workspace_creation.form.url.placeholder")}
                  />
                </InputGroup>
              </Field>
            )}
          />
          {slugError && (
            <p className="-mt-3 text-body-xs-regular text-danger-primary">
              {t("workspace_creation.errors.validation.url_already_taken")}
            </p>
          )}
          {slugValidationErrorMessage && (
            <p className="text-body-xs-regular text-danger-primary">{slugValidationErrorMessage}</p>
          )}
        </div>
        <div className="flex flex-col gap-2 text-body-xs-regular">
          <span>
            {t("workspace_creation.form.organization_size.label")}
            <span className="ml-0.5 text-danger-primary">*</span>
          </span>
          <div className="w-full">
            <Controller
              name="organization_size"
              control={control}
              rules={{ required: "common.errors.required" }}
              render={({ field: { value, onChange } }) => (
                <Select<string>
                  value={ORGANIZATION_SIZE.find((item) => item === value) ?? null}
                  onChange={onChange}
                  getValues={() => ORGANIZATION_SIZE}
                  getOptionValue={(item) => item}
                  getOptionLabel={(item) =>
                    item === "Just myself" ? t("workspace_creation.form.organization_size.just_myself") : item
                  }
                  showSearch={false}
                  pinSelected={false}
                  placeholder={t("workspace_creation.form.organization_size.placeholder")}
                >
                  <Select.Trigger<string> variant="select-2xl">
                    {(selected) => (
                      <span className="grow truncate text-left">
                        {selected[0]
                          ? selected[0] === "Just myself"
                            ? t("workspace_creation.form.organization_size.just_myself")
                            : selected[0]
                          : t("workspace_creation.form.organization_size.placeholder")}
                      </span>
                    )}
                  </Select.Trigger>
                </Select>
              )}
            />
            {organizationSizeValidationErrorMessage && (
              <span className="text-body-xs-regular text-danger-primary">{organizationSizeValidationErrorMessage}</span>
            )}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-4">
        {secondaryButton}
        <Button
          variant="primary"
          type="submit"
          size="lg"
          stretch="auto"
          label={isSubmitting ? t(primaryButtonText.loading) : t(primaryButtonText.default)}
          disabled={!isValid}
          loading={isSubmitting}
        />
        {!secondaryButton && (
          <Button
            variant="secondary"
            type="button"
            size="lg"
            stretch="auto"
            label={t("common.go_back")}
            onClick={() => router.back()}
          />
        )}
      </div>
    </form>
  );
});
