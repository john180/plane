/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useMemo, useState } from "react";
import { observer } from "mobx-react";
// plane imports
import { EEstimateSystem, ESTIMATE_SYSTEMS } from "@plane/constants";
import { useTranslation } from "@plane/i18n";
import { Button } from "@makeplane/propel/components/button";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { ChevronLeftOutline } from "@makeplane/propel/icons";
import { setToast } from "@plane/blocks/toast";
import type { IEstimateFormData, TEstimateSystemKeys } from "@plane/types";
import {
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogHeading,
  DialogMain,
  DialogProgression,
  DialogTitle,
} from "@makeplane/propel/components/dialog";
// hooks
import { useProjectEstimates } from "@/hooks/store/estimates";
// local imports
import { EstimatePointCreateRoot } from "../points";
import { EstimateCreateStageOne } from "./stage-one";
import {
  addStageTwoEstimateDraft,
  applySubmitValidationReasons,
  createStageTwoEstimateDrafts,
  findDuplicateStageTwoEstimateDraftIds,
  hasBlockingEstimateDraftErrors,
  removeStageTwoEstimateDraft,
  reorderStageTwoEstimateDrafts,
  resolveEffectiveEstimateDraftErrors,
  syncStageTwoEstimateDraftsForLocale,
  toEstimatePointsSubmissionPayload,
  updateStageTwoEstimateDraft,
  type TEstimateDraftErrorMap,
  type TEstimateDraftPoint,
  type TEstimateValidationErrorReason,
} from "./stage-two-defaults.helper";

type TCreateEstimateModal = {
  workspaceSlug: string;
  projectId: string;
  isOpen: boolean;
  handleClose: () => void;
};

type TCreateEstimateModalContent = Omit<TCreateEstimateModal, "isOpen">;

const CreateEstimateModalContent = observer(function CreateEstimateModalContent(props: TCreateEstimateModalContent) {
  // props
  const { workspaceSlug, projectId, handleClose } = props;
  // hooks
  const { createEstimate } = useProjectEstimates();
  const { t, currentLocale } = useTranslation();
  // states
  const [estimateSystem, setEstimateSystem] = useState<TEstimateSystemKeys>(EEstimateSystem.POINTS);
  const [selectedTemplate, setSelectedTemplate] = useState<string | undefined>(undefined);
  const [estimatePoints, setEstimatePoints] = useState<TEstimateDraftPoint[] | undefined>(undefined);
  const [estimatePointError, setEstimatePointError] = useState<TEstimateDraftErrorMap>(undefined);
  const [buttonLoader, setButtonLoader] = useState(false);

  const handleUpdatePoints = (newPoints: TEstimateDraftPoint[] | undefined) => setEstimatePoints(newPoints);

  const handleSelectTemplate = (templateType: string) => {
    const templateValues = ESTIMATE_SYSTEMS[estimateSystem]?.templates[templateType]?.values;
    if (!templateValues) return;
    setSelectedTemplate(templateType);
    setEstimatePointError(undefined);
    handleUpdatePoints(
      createStageTwoEstimateDrafts({
        estimateSystem,
        templateType,
        templateValues,
        t,
      })
    );
  };

  const localizedEstimatePoints = useMemo(() => {
    void currentLocale;
    return estimatePoints
      ? syncStageTwoEstimateDraftsForLocale({
          drafts: estimatePoints,
          estimateSystem,
          templateType: selectedTemplate,
          t,
        })
      : undefined;
  }, [currentLocale, estimatePoints, estimateSystem, selectedTemplate, t]);

  const duplicateDraftIds = useMemo(
    () =>
      localizedEstimatePoints
        ? findDuplicateStageTwoEstimateDraftIds(localizedEstimatePoints, estimateSystem)
        : new Set<string>(),
    [estimateSystem, localizedEstimatePoints]
  );

  const effectiveEstimatePointError = useMemo<TEstimateDraftErrorMap>(
    () =>
      resolveEffectiveEstimateDraftErrors({
        rawErrors: estimatePointError,
        drafts: localizedEstimatePoints,
        estimateType: estimateSystem,
        duplicateDraftIds,
      }),
    [duplicateDraftIds, estimatePointError, estimateSystem, localizedEstimatePoints]
  );

  const handleEstimatePointError = (
    errorKey: string,
    oldValue: string,
    newValue: string,
    reason: TEstimateValidationErrorReason | undefined,
    mode: "add" | "delete" = "add"
  ) => {
    setEstimatePointError((prev) => {
      if (mode === "add") {
        return { ...prev, [errorKey]: { oldValue, newValue, reason } };
      } else {
        if (!prev || !(errorKey in prev)) return prev;
        const newError = { ...prev };
        delete newError[errorKey];
        return newError;
      }
    });
  };

  const validateEstimatePointError = () =>
    hasBlockingEstimateDraftErrors({
      effectiveErrors: effectiveEstimatePointError,
      drafts: localizedEstimatePoints,
      duplicateDraftIds,
    });

  const handleCreateEstimate = async () => {
    if (!validateEstimatePointError()) {
      try {
        if (!workspaceSlug || !projectId || !localizedEstimatePoints) return;
        setButtonLoader(true);
        const payload: IEstimateFormData = {
          estimate: {
            name: ESTIMATE_SYSTEMS[estimateSystem]?.name,
            type: estimateSystem,
            last_used: true,
          },
          estimate_points: toEstimatePointsSubmissionPayload(localizedEstimatePoints),
        };
        await createEstimate(workspaceSlug, projectId, payload);
        setButtonLoader(false);
        setToast({
          type: "success",
          title: t("project_settings.estimates.toasts.created.success.title"),
          message: t("project_settings.estimates.toasts.created.success.message"),
        });
        handleClose();
      } catch {
        setButtonLoader(false);
        setToast({
          type: "error",
          title: t("project_settings.estimates.toasts.created.error.title"),
          message: t("project_settings.estimates.toasts.created.error.message"),
        });
      }
    } else {
      setEstimatePointError((prev) =>
        applySubmitValidationReasons({
          rawErrors: prev,
          effectiveErrors: effectiveEstimatePointError,
          drafts: localizedEstimatePoints,
        })
      );
    }
  };

  // derived values
  const renderEstimateStepsCount = useMemo(() => (estimatePoints ? "2" : "1"), [estimatePoints]);

  return (
    <DialogContent size="md">
      <DialogMain>
        {/* heading */}
        <DialogHeader>
          <DialogProgression>
            {estimatePoints && (
              <IconButton
                variant="ghost"
                size="xs"
                aria-label={t("common.go_back")}
                icon={<ChevronLeftOutline />}
                onClick={() => {
                  setEstimateSystem(EEstimateSystem.POINTS);
                  setSelectedTemplate(undefined);
                  setEstimatePointError(undefined);
                  handleUpdatePoints(undefined);
                }}
              />
            )}
            {t("project_settings.estimates.create.step", {
              step: renderEstimateStepsCount,
              total: 2,
            })}
          </DialogProgression>
          <DialogHeading>
            <DialogTitle>{t("project_settings.estimates.new")}</DialogTitle>
          </DialogHeading>
        </DialogHeader>

        {/* estimate steps */}
        <DialogBody tabIndex={0}>
          {!estimatePoints && (
            <EstimateCreateStageOne
              estimateSystem={estimateSystem}
              handleEstimateSystem={setEstimateSystem}
              handleEstimatePoints={handleSelectTemplate}
            />
          )}
          {localizedEstimatePoints && (
            <EstimatePointCreateRoot
              workspaceSlug={workspaceSlug}
              projectId={projectId}
              estimateId={undefined}
              estimateType={estimateSystem}
              estimatePoints={localizedEstimatePoints}
              setEstimatePoints={setEstimatePoints}
              onAddEstimatePoint={(point: TEstimateDraftPoint) =>
                setEstimatePoints((prev) => addStageTwoEstimateDraft(prev ?? [], point))
              }
              onUpdateEstimatePoint={(identity: string, value: string) =>
                setEstimatePoints((prev) => updateStageTwoEstimateDraft(prev ?? [], identity, value))
              }
              onRemoveEstimatePoint={(identity: string) => {
                setEstimatePoints((prev) => removeStageTwoEstimateDraft(prev ?? [], identity));
                setEstimatePointError((prev) => {
                  if (!prev || !(identity in prev)) return prev;
                  const nextError = { ...prev };
                  delete nextError[identity];
                  return nextError;
                });
              }}
              onReorderEstimatePoints={(points: TEstimateDraftPoint[]) =>
                setEstimatePoints(reorderStageTwoEstimateDrafts(points))
              }
              estimatePointError={effectiveEstimatePointError}
              handleEstimatePointError={handleEstimatePointError}
            />
          )}
        </DialogBody>
      </DialogMain>

      <DialogActions>
        <Button
          variant="secondary"
          size="md"
          onClick={handleClose}
          disabled={buttonLoader}
          stretch="auto"
          label={t("common.cancel")}
        />
        {estimatePoints && (
          <Button
            variant="primary"
            size="md"
            onClick={handleCreateEstimate}
            disabled={buttonLoader}
            stretch="auto"
            label={buttonLoader ? t("common.creating") : t("project_settings.estimates.create.label")}
          />
        )}
      </DialogActions>
    </DialogContent>
  );
});

export const CreateEstimateModal = observer(function CreateEstimateModal(props: TCreateEstimateModal) {
  const { workspaceSlug, projectId, isOpen, handleClose } = props;

  return (
    <Dialog
      open={isOpen}
      disablePointerDismissal
      onOpenChange={(open, eventDetails) => {
        if (open) return;
        // The legacy modal took no `handleClose`, so Escape was swallowed: only Cancel closed it.
        if (eventDetails.reason === "escape-key") return;
        handleClose();
      }}
    >
      {isOpen ? (
        <CreateEstimateModalContent workspaceSlug={workspaceSlug} projectId={projectId} handleClose={handleClose} />
      ) : null}
    </Dialog>
  );
});
