/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useTranslation } from "@plane/i18n";
import type { Dispatch, SetStateAction } from "react";
import { useCallback, useState } from "react";
import { observer } from "mobx-react";
// plane imports
import { ESTIMATE_SYSTEMS, estimateCount } from "@plane/constants";
import { Button } from "@makeplane/propel/components/button";
import { Icon } from "@makeplane/propel/components/icon";
import { AddOutline } from "@makeplane/propel/icons";
import type { TEstimatePointsObject, TEstimateSystemKeys } from "@plane/types";
import { Sortable } from "@plane/blocks/common";
// local imports
import {
  createEstimateDraftId,
  getEstimatePointIdentity,
  type TEstimateDraftErrorMap,
  type TEstimateDraftPoint,
  type TEstimateValidationErrorReason,
} from "../create/stage-two-defaults.helper";
import { EstimatePointCreate } from "./create";
import { EstimatePointItemPreview } from "./preview";

type TEstimatePointCreateRoot = {
  workspaceSlug: string;
  projectId: string;
  estimateId: string | undefined;
  estimateType: TEstimateSystemKeys;
  estimatePoints: TEstimateDraftPoint[];
  setEstimatePoints: Dispatch<SetStateAction<TEstimateDraftPoint[] | undefined>>;
  onAddEstimatePoint?: (point: TEstimateDraftPoint) => void;
  onUpdateEstimatePoint?: (identity: string, value: string) => void;
  onRemoveEstimatePoint?: (identity: string) => void;
  onReorderEstimatePoints?: (points: TEstimateDraftPoint[]) => void;
  estimatePointError?: TEstimateDraftErrorMap;
  handleEstimatePointError?: (
    errorKey: string,
    oldValue: string,
    newValue: string,
    reason: TEstimateValidationErrorReason | undefined,
    mode: "add" | "delete"
  ) => void;
};

export const EstimatePointCreateRoot = observer(function EstimatePointCreateRoot(props: TEstimatePointCreateRoot) {
  const { t } = useTranslation();
  // props
  const {
    workspaceSlug,
    projectId,
    estimateId,
    estimateType,
    estimatePoints,
    setEstimatePoints,
    onAddEstimatePoint,
    onUpdateEstimatePoint,
    onRemoveEstimatePoint,
    onReorderEstimatePoints,
    estimatePointError,
    handleEstimatePointError,
  } = props;
  // states
  const [estimatePointCreate, setEstimatePointCreate] = useState<TEstimateDraftPoint[] | undefined>(undefined);

  const handleEstimatePoint = useCallback(
    (mode: "add" | "remove" | "update", value: TEstimateDraftPoint) => {
      const pointIdentity = getEstimatePointIdentity(value);
      switch (mode) {
        case "add":
          if (onAddEstimatePoint) {
            onAddEstimatePoint(value);
          } else {
            setEstimatePoints((prevValue) => {
              prevValue = prevValue ? [...prevValue] : [];
              return [...prevValue, value];
            });
          }
          break;
        case "update":
          if (onUpdateEstimatePoint) {
            onUpdateEstimatePoint(pointIdentity, value.value);
          } else {
            setEstimatePoints((prevValue) => {
              prevValue = prevValue ? [...prevValue] : [];
              return prevValue.map((item) =>
                getEstimatePointIdentity(item) === pointIdentity ? { ...item, value: value.value } : item
              );
            });
          }
          break;
        case "remove":
          if (onRemoveEstimatePoint) {
            onRemoveEstimatePoint(pointIdentity);
          } else {
            setEstimatePoints((prevValue) => {
              prevValue = prevValue ? [...prevValue] : [];
              return prevValue.filter((item) => getEstimatePointIdentity(item) !== pointIdentity);
            });
          }
          break;
        default:
          break;
      }
    },
    [onAddEstimatePoint, onRemoveEstimatePoint, onUpdateEstimatePoint, setEstimatePoints]
  );

  const handleEstimatePointCreate = (mode: "add" | "remove", value: TEstimateDraftPoint) => {
    const createIdentity = getEstimatePointIdentity(value);
    switch (mode) {
      case "add":
        setEstimatePointCreate((prevValue) => [...(prevValue ?? []), value]);
        break;
      case "remove":
        setEstimatePointCreate((prevValue) =>
          (prevValue ?? []).filter((item) => getEstimatePointIdentity(item) !== createIdentity)
        );
        break;
      default:
        break;
    }
  };

  const handleDragEstimatePoints = (updatedEstimatedOrder: TEstimateDraftPoint[]) => {
    if (onReorderEstimatePoints) {
      onReorderEstimatePoints(updatedEstimatedOrder);
      return;
    }
    const updatedEstimateKeysOrder = updatedEstimatedOrder.map((item, index) => ({ ...item, key: index + 1 }));
    setEstimatePoints(() => updatedEstimateKeysOrder);
  };

  const handleCreate = () => {
    if (estimatePoints && estimatePoints.length + (estimatePointCreate?.length || 0) <= estimateCount.max - 1) {
      const currentKey = estimatePoints.length + (estimatePointCreate?.length || 0) + 1;
      const createDraftId = createEstimateDraftId("estimate-create");
      handleEstimatePointCreate("add", {
        id: undefined,
        key: currentKey,
        value: "",
        draftId: createDraftId,
      });
      handleEstimatePointError?.(createDraftId, "", "", undefined, "add");
    }
  };

  if (!workspaceSlug || !projectId) return <></>;
  const estimateSystemLabel = ESTIMATE_SYSTEMS[estimateType]?.i18n_name
    ? t(ESTIMATE_SYSTEMS[estimateType].i18n_name)
    : estimateType;

  return (
    <div className="flex flex-col gap-2 px-1">
      <div className="text-body-xs-medium text-secondary">{estimateSystemLabel}</div>

      <div>
        <Sortable
          data={estimatePoints}
          render={(value: TEstimateDraftPoint) => {
            const pointIdentity = getEstimatePointIdentity(value);
            return (
              <EstimatePointItemPreview
                workspaceSlug={workspaceSlug}
                projectId={projectId}
                estimateId={estimateId}
                estimateType={estimateType}
                estimatePointId={value?.id}
                estimatePoints={estimatePoints}
                estimatePoint={value}
                handleEstimatePointValueUpdate={(estimatePointValue: string) =>
                  handleEstimatePoint("update", { ...value, value: estimatePointValue })
                }
                handleEstimatePointValueRemove={() => handleEstimatePoint("remove", value)}
                estimatePointError={estimatePointError?.[pointIdentity] || undefined}
                handleEstimatePointError={(
                  newValue: string,
                  reason: TEstimateValidationErrorReason | undefined,
                  mode: "add" | "delete" = "add"
                ) =>
                  handleEstimatePointError &&
                  handleEstimatePointError(pointIdentity, value.value, newValue, reason, mode)
                }
              />
            );
          }}
          onChange={(data: TEstimatePointsObject[]) => handleDragEstimatePoints(data as TEstimateDraftPoint[])}
          keyExtractor={(item: TEstimateDraftPoint) => getEstimatePointIdentity(item)}
        />
      </div>

      {estimatePointCreate &&
        estimatePointCreate.map((estimatePoint) => {
          const createIdentity = getEstimatePointIdentity(estimatePoint);
          return (
            <EstimatePointCreate
              key={createIdentity}
              workspaceSlug={workspaceSlug}
              projectId={projectId}
              estimateId={estimateId}
              estimateType={estimateType}
              estimatePoints={estimatePoints}
              handleEstimatePointValue={(estimatePointValue: string) =>
                handleEstimatePoint("add", {
                  ...estimatePoint,
                  draftId: createEstimateDraftId(),
                  value: estimatePointValue,
                })
              }
              closeCallBack={() => handleEstimatePointCreate("remove", estimatePoint)}
              handleCreateCallback={() => estimatePointCreate.length === 1 && handleCreate()}
              estimatePointError={estimatePointError?.[createIdentity] || undefined}
              handleEstimatePointError={(
                newValue: string,
                reason: TEstimateValidationErrorReason | undefined,
                mode: "add" | "delete" = "add"
              ) =>
                handleEstimatePointError &&
                handleEstimatePointError(createIdentity, estimatePoint.value, newValue, reason, mode)
              }
            />
          );
        })}
      {estimatePoints && estimatePoints.length + (estimatePointCreate?.length || 0) <= estimateCount.max - 1 && (
        <div className="self-start">
          <Button
            variant="ghost"
            size="sm"
            stretch="auto"
            label={t("common.add_item", { item: estimateSystemLabel })}
            icon={<Icon icon={AddOutline} />}
            iconPosition="start"
            onClick={handleCreate}
          />
        </div>
      )}
    </div>
  );
});
