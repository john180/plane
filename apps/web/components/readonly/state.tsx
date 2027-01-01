/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect, useRef, useState } from "react";
import { observer } from "mobx-react";
// plane imports
import { getLocalizedStateName, useTranslation } from "@plane/i18n";
import { StateGroupIcon } from "@plane/blocks/icons";
import { Loader } from "@plane/blocks/skeleton";
import { cn } from "@plane/utils";
// hooks
import { useProjectState } from "@/hooks/store/use-project-state";

export type TReadonlyStateProps = {
  className?: string;
  iconSize?: string;
  hideIcon?: boolean;
  value: string | undefined | null;
  placeholder?: string;
  projectId: string | undefined;
  workspaceSlug: string;
};

export const ReadonlyState = observer(function ReadonlyState(props: TReadonlyStateProps) {
  const { className, iconSize = "size-4", hideIcon = false, value, placeholder, projectId, workspaceSlug } = props;
  // states
  const fetchKey = projectId && workspaceSlug ? `${workspaceSlug}:${projectId}` : null;
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const fetchedKeyRef = useRef<string | null>(null);
  const activeFetchKeyRef = useRef<string | null>(null);
  const isMountedRef = useRef(true);
  const { t } = useTranslation();
  const { getStateById, getProjectStateIds, fetchProjectStates } = useProjectState();
  // derived values
  const stateIds = getProjectStateIds(projectId);
  const hasLoadedProjectStates = stateIds !== undefined;
  const state = getStateById(value);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    activeFetchKeyRef.current = fetchKey;

    if (!projectId || !workspaceSlug || !fetchKey || hasLoadedProjectStates) {
      fetchedKeyRef.current = null;
      setLoadingKey(null);
      return;
    }

    if (fetchedKeyRef.current === fetchKey) return;
    fetchedKeyRef.current = fetchKey;
    setLoadingKey(fetchKey);

    const fetchStates = async () => {
      try {
        await fetchProjectStates(workspaceSlug, projectId);
      } catch {
        // Ensure loader exits cleanly on fetch failure without triggering infinite retries.
      } finally {
        if (isMountedRef.current && activeFetchKeyRef.current === fetchKey) {
          setLoadingKey((current) => (current === fetchKey ? null : current));
        }
      }
    };

    void fetchStates();
  }, [fetchKey, fetchProjectStates, hasLoadedProjectStates, projectId, workspaceSlug]);

  const isLoading = !hasLoadedProjectStates && loadingKey !== null && loadingKey === fetchKey;

  if (isLoading) {
    return (
      <Loader className={cn("flex items-center gap-1 text-body-xs-regular", className)}>
        <Loader.Item height="16px" width="16px" className="rounded-full" />
        <Loader.Item height="16px" width="50px" />
      </Loader>
    );
  }

  return (
    <div className={cn("flex items-center gap-1 text-body-xs-regular", className)}>
      {!hideIcon && (
        <StateGroupIcon
          stateGroup={state?.group ?? "backlog"}
          className={cn(iconSize, "flex-shrink-0")}
          color={state?.color}
        />
      )}
      <span className="flex-grow truncate">
        {state ? getLocalizedStateName(t, state) : (placeholder ?? t("common.none"))}
      </span>
    </div>
  );
});
