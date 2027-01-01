/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useRef, useState } from "react";
import { observer } from "mobx-react";
import { Controller, useForm, useWatch } from "react-hook-form";
// constants
import { Field } from "@makeplane/propel/components/field";
import { Input, InputGroup } from "@makeplane/propel/components/input";
import { ORGANIZATION_SIZE, RESTRICTED_URLS } from "@plane/constants";
// types
import { useTranslation } from "@plane/i18n";
import { Button } from "@makeplane/propel/elements/button";
import { setToast } from "@plane/blocks/toast";
import type { IUser, IWorkspace, TOnboardingSteps } from "@plane/types";
// ui
import { Select } from "@plane/blocks/select";
import { Spinner } from "@plane/blocks/spinner";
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
import { useUserProfile, useUserSettings } from "@/hooks/store/user";
// services
import { WorkspaceService } from "@/services/workspace.service";

type Props = {
  stepChange: (steps: Partial<TOnboardingSteps>) => Promise<void>;
  user: IUser | undefined;
  invitedWorkspaces: number;
  handleCurrentViewChange: () => void;
};

// services
const workspaceService = new WorkspaceService();

export const CreateWorkspace = observer(function CreateWorkspace(props: Props) {
  const { stepChange, user, invitedWorkspaces, handleCurrentViewChange } = props;
  // states
  const [takenSlug, setTakenSlug] = useState<string | null>(null);
  const [slugValidationError, setSlugValidationError] = useState<TWorkspaceSlugValidationErrorState>(null);
  const slugCheckRequestIdRef = useRef(0);
  // plane hooks
  const { t } = useTranslation();
  // store hooks
  const { updateUserProfile } = useUserProfile();
  const { fetchCurrentUserSettings } = useUserSettings();
  const { createWorkspace, fetchWorkspaces } = useWorkspace();
  // form info
  const {
    handleSubmit,
    control,
    setValue,
    getValues,
    formState: { errors, isSubmitting, isValid },
  } = useForm<IWorkspace>({
    defaultValues: {
      name: "",
      slug: "",
      organization_size: "",
    },
    mode: "onChange",
  });
  const currentSlug = useWatch({ control, name: "slug" }) ?? "";
  const activeSlugValidationErrorKey = getActiveWorkspaceSlugValidationErrorKey(slugValidationError, currentSlug);
  const invalidSlug = Boolean(activeSlugValidationErrorKey);
  const slugError = Boolean(takenSlug && currentSlug && takenSlug === currentSlug);

  const handleCreateWorkspace = async (formData: IWorkspace) => {
    if (isSubmitting) return;

    const requestId = ++slugCheckRequestIdRef.current;
    const checkedSlug = formData.slug;
    try {
      const res = await workspaceService.workspaceSlugCheck(checkedSlug);
      if (requestId !== slugCheckRequestIdRef.current || getValues("slug") !== checkedSlug) {
        return;
      }
      if (res?.status === true && !RESTRICTED_URLS.includes(checkedSlug)) {
        setTakenSlug(null);
        const workspaceResponse = await createWorkspace(formData);
        setToast({
          type: "success",
          title: t("workspace_creation.toast.success.title"),
          message: t("workspace_creation.toast.success.message"),
        });
        await fetchWorkspaces();
        await completeStep(workspaceResponse.id);
      } else setTakenSlug(checkedSlug);
    } catch (_error) {
      setToast({
        type: "error",
        title: t("workspace_creation.toast.error.title"),
        message: t("workspace_creation.toast.error.message"),
      });
    }
  };

  const completeStep = async (workspaceId: string) => {
    if (!user) return;
    const payload: Partial<TOnboardingSteps> = {
      workspace_create: true,
      workspace_join: true,
    };

    await stepChange(payload);
    await updateUserProfile({
      last_workspace_id: workspaceId,
    });
    await fetchCurrentUserSettings();
  };

  const isButtonDisabled = !isValid || invalidSlug || isSubmitting;
  const slugValidationErrorMessage = translateWorkspaceSlugError(
    t,
    activeSlugValidationErrorKey,
    errors.slug?.type,
    errors.slug?.message
  );
  const nameValidationErrorMessage = translateWorkspaceNameError(t, errors.name);
  const organizationSizeValidationErrorMessage = translateWorkspaceOrganizationSizeError(t, errors.organization_size);

  return (
    <div className="space-y-4">
      {!!invitedWorkspaces && (
        <>
          <Button
            variant="ghost"
            size="lg"
            stretch="full"
            onClick={handleCurrentViewChange}
            render={<button type="button" className="flex items-center gap-2 bg-surface-2 text-body-sm-regular" />}
          >
            {t("onboarding.workspace.join_invited_workspaces")}{" "}
            <span className="flex h-4 w-4 items-center justify-center rounded-xs bg-accent-primary/80 text-caption-sm-medium text-on-color">
              {invitedWorkspaces}
            </span>
          </Button>
          <div className="mx-auto mt-4 flex items-center sm:w-96">
            <hr className="w-full border-strong" />
            <p className="mx-3 flex-shrink-0 text-center text-body-xs-regular text-placeholder">
              {t("shared_copy.divider.or")}
            </p>
            <hr className="w-full border-strong" />
          </div>
        </>
      )}
      <div className="mx-auto space-y-1 py-4 text-center">
        <h3 className="text-h3-bold text-primary">{t("workspace_creation.heading")}</h3>
        <p className="font-medium text-placeholder">{t("workspace_creation.subheading")}</p>
      </div>
      <form className="mx-auto mt-2 w-full space-y-4" onSubmit={handleSubmit(handleCreateWorkspace)}>
        <div className="space-y-1">
          <label
            className="text-body-xs-medium text-tertiary after:ml-0.5 after:text-danger-primary after:content-['*']"
            htmlFor="name"
          >
            {t("workspace_creation.form.name.label")}
          </label>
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
              <div className="relative flex items-center rounded-md">
                <Field name="name" invalid={Boolean(errors.name)}>
                  <InputGroup size="2xl">
                    <Input
                      size="2xl"
                      id="name"
                      name="name"
                      type="text"
                      value={value}
                      onChange={(event) => {
                        const nextSlug = event.target.value.toLocaleLowerCase().trim().replace(/ /g, "-");
                        slugCheckRequestIdRef.current += 1;
                        setTakenSlug(null);
                        setSlugValidationError(createWorkspaceSlugValidationError(nextSlug));
                        onChange(event.target.value);
                        setValue("name", event.target.value);
                        setValue("slug", nextSlug, {
                          shouldValidate: true,
                        });
                      }}
                      placeholder={t("workspace_creation.form.name.placeholder")}
                      ref={ref}
                      autoFocus
                    />
                  </InputGroup>
                </Field>
              </div>
            )}
          />
          {nameValidationErrorMessage && (
            <span className="text-body-xs-regular text-danger-primary">{nameValidationErrorMessage}</span>
          )}
        </div>
        <div className="space-y-1">
          <label
            className="text-body-xs-medium text-tertiary after:ml-0.5 after:text-danger-primary after:content-['*']"
            htmlFor="slug"
          >
            {t("workspace_creation.form.url.label")}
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
            render={({ field: { value, ref, onChange } }) => (
              <Field name="slug" invalid={invalidSlug || Boolean(errors.slug)}>
                <InputGroup size="2xl">
                  <span className="text-body-xs-regular whitespace-nowrap">{window && window.location.host}/</span>
                  <Input
                    size="2xl"
                    id="slug"
                    name="slug"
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
          <p className="text-body-xs-regular text-tertiary">{t("workspace_creation.form.url.edit_slug")}</p>
          {slugError && (
            <p className="-mt-3 text-body-xs-regular text-danger-primary">
              {t("workspace_creation.errors.validation.url_already_taken")}
            </p>
          )}
          {slugValidationErrorMessage && (
            <p className="text-body-xs-regular text-danger-primary">{slugValidationErrorMessage}</p>
          )}
        </div>
        <hr className="w-full border-strong" />
        <div className="space-y-1">
          <label
            className="text-body-xs-medium text-tertiary after:ml-0.5 after:text-danger-primary after:content-['*']"
            htmlFor="organization_size"
          >
            {t("workspace_creation.form.organization_size.label")}
          </label>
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
                  <Select.Trigger<string> id="organization_size" variant="select-xl">
                    {(selected) => (
                      <span className="grow truncate text-left">
                        {selected[0] ? (
                          selected[0] === "Just myself" ? (
                            t("workspace_creation.form.organization_size.just_myself")
                          ) : (
                            selected[0]
                          )
                        ) : (
                          <span className="text-placeholder">
                            {t("workspace_creation.form.organization_size.placeholder")}
                          </span>
                        )}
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
        <Button variant="primary" type="submit" size="lg" stretch="full" disabled={isButtonDisabled}>
          {isSubmitting ? <Spinner height="20px" width="20px" /> : t("workspace_creation.button.default")}
        </Button>
      </form>
    </div>
  );
});
