/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useRef, useState } from "react";
import { observer } from "mobx-react";
import { Controller, useForm, useWatch } from "react-hook-form";
// plane imports
import { ORGANIZATION_SIZE, RESTRICTED_URLS } from "@plane/constants";
import { useTranslation } from "@plane/i18n";
import { Button } from "@makeplane/propel/components/button";
import { InputField } from "@makeplane/propel/components/input-field";
import { Icon } from "@makeplane/propel/components/icon";
import { Toggle } from "@makeplane/propel/components/toggle";
import { TickCircleOutline } from "@makeplane/propel/icons";
import { setToast } from "@plane/blocks/toast";
import type { IUser, IWorkspace } from "@plane/types";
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
import { useInstance } from "@/hooks/store/use-instance";
import { useWorkspace } from "@/hooks/store/use-workspace";
import { useUserProfile, useUserSettings } from "@/hooks/store/user";
// services
import { WorkspaceService } from "@/services/workspace.service";
// local components
import { CommonOnboardingHeader } from "../common";

type Props = {
  user: IUser | undefined;
  onComplete: (skipInvites?: boolean) => void;
  handleCurrentViewChange: () => void;
  hasInvitations?: boolean;
};

const workspaceService = new WorkspaceService();

export const WorkspaceCreateStep = observer(function WorkspaceCreateStep({
  user,
  onComplete,
  handleCurrentViewChange,
  hasInvitations = false,
}: Props) {
  // states
  const [takenSlug, setTakenSlug] = useState<string | null>(null);
  const [slugValidationError, setSlugValidationError] = useState<TWorkspaceSlugValidationErrorState>(null);
  const slugCheckRequestIdRef = useRef(0);
  // plane hooks
  const { t } = useTranslation();
  // store hooks
  const { config } = useInstance();
  const { updateUserProfile } = useUserProfile();
  const { fetchCurrentUserSettings } = useUserSettings();
  const { createWorkspace, fetchWorkspaces } = useWorkspace();

  const isWorkspaceCreationDisabled = config?.is_workspace_creation_disabled ?? false;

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
          await fetchWorkspaces();
          await completeStep(workspaceResponse.id);
          onComplete(formData.organization_size === "Just myself");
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

  const completeStep = async (workspaceId: string) => {
    if (!user) return;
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

  if (isWorkspaceCreationDisabled) {
    return (
      <div className="flex flex-col gap-10">
        <span className="text-center text-body-sm-regular text-tertiary">
          {t("onboarding.workspace.creation_restricted")}
        </span>
      </div>
    );
  }
  return (
    <form
      className="flex flex-col gap-10"
      onSubmit={(e) => {
        void handleSubmit(handleCreateWorkspace)(e);
      }}
    >
      <CommonOnboardingHeader
        title={t("workspace_creation.heading")}
        description={t("onboarding.workspace.description")}
      />
      <div className="flex flex-col gap-8">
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
            <InputField
              id="name"
              name="name"
              size="xl"
              orientation="vertical"
              label={t("workspace_creation.form.name.label")}
              required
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
              placeholder={t("onboarding.workspace.name_placeholder")}
              ref={ref}
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus
              error={nameValidationErrorMessage}
            />
          )}
        />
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
            <InputField
              id="slug"
              name="slug"
              size="xl"
              orientation="vertical"
              label={t("workspace_creation.form.url.label")}
              required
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
              startIcon={
                <span
                  className="max-w-1/2 min-w-0 truncate text-body-sm-regular text-secondary"
                  title={window && window.location.host}
                >
                  {window && window.location.host}/
                </span>
              }
              hint={t("workspace_creation.form.url.edit_slug")}
              error={
                slugError || slugValidationErrorMessage ? (
                  <>
                    {slugError && (
                      <span className="block">{t("workspace_creation.errors.validation.url_already_taken")}</span>
                    )}
                    {slugValidationErrorMessage && <span className="block">{slugValidationErrorMessage}</span>}
                  </>
                ) : undefined
              }
            />
          )}
        />
        <fieldset className="flex min-w-0 flex-col gap-2">
          <legend className="mb-2 text-body-sm-medium text-primary after:ml-0.5 after:text-danger-primary after:content-['*']">
            {t("workspace_creation.form.organization_size.label")}
          </legend>
          <div className="w-full">
            <Controller
              name="organization_size"
              control={control}
              rules={{ required: "common.errors.required" }}
              render={({ field: { value, onChange } }) => (
                <div className="flex flex-wrap gap-3">
                  {ORGANIZATION_SIZE.map((size) => (
                    <Toggle
                      key={size}
                      label={size === "Just myself" ? t("workspace_creation.form.organization_size.just_myself") : size}
                      size="md"
                      startIcon={<Icon icon={TickCircleOutline} />}
                      pressed={value === size}
                      onPressedChange={() => onChange(size)}
                    />
                  ))}
                </div>
              )}
            />
            {organizationSizeValidationErrorMessage && (
              <span className="text-body-xs-regular text-danger-primary">{organizationSizeValidationErrorMessage}</span>
            )}
          </div>
        </fieldset>
      </div>
      <div className="flex flex-col gap-4">
        <Button
          variant="primary"
          type="submit"
          size="lg"
          stretch="full"
          disabled={isButtonDisabled}
          loading={isSubmitting}
          label={t("workspace_creation.button.default")}
        />
        {hasInvitations && (
          <Button
            variant="ghost"
            size="lg"
            stretch="full"
            onClick={handleCurrentViewChange}
            label={t("onboarding.workspace.join_existing")}
          />
        )}
      </div>
    </form>
  );
});
