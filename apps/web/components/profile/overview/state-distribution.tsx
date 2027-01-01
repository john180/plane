/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// plane imports
import { STATE_GROUPS } from "@plane/constants";
import { useTranslation } from "@plane/i18n";
import { PieChart } from "@plane/blocks/charts/pie-chart";
import { EmptyStateCompact } from "@plane/blocks/empty-state";
import type { IUserProfileData, IUserStateDistribution } from "@plane/types";
import { Card } from "@plane/blocks/card";
import { capitalizeFirstLetter } from "@plane/utils";

type Props = {
  stateDistribution: IUserStateDistribution[];
  userProfile: IUserProfileData | undefined;
};

const STATE_GROUP_LABEL_KEYS: Record<string, string> = {
  backlog: "management.state_groups.backlog",
  unstarted: "management.state_groups.unstarted",
  started: "management.state_groups.started",
  completed: "management.state_groups.completed",
  cancelled: "management.state_groups.cancelled",
};

export function ProfileStateDistribution({ stateDistribution, userProfile }: Props) {
  const { t } = useTranslation();
  if (!userProfile) return null;

  const getStateGroupLabel = (stateGroup: string) => {
    const labelKey = STATE_GROUP_LABEL_KEYS[stateGroup];
    return labelKey
      ? t(labelKey)
      : (STATE_GROUPS[stateGroup as keyof typeof STATE_GROUPS]?.label ?? capitalizeFirstLetter(stateGroup));
  };

  return (
    <div className="flex flex-col space-y-2">
      <h3 className="text-h6-medium">{t("profile.stats.state_distribution.title")}</h3>
      <Card className="h-full rounded-xl border border-subtle-1 bg-layer-2 pl-0">
        {userProfile.state_distribution.length > 0 ? (
          <div className="grid h-[300px] w-full grid-cols-1 gap-x-6 md:grid-cols-2">
            <PieChart
              className="size-full"
              dataKey="value"
              margin={{
                top: 0,
                right: -10,
                bottom: 12,
                left: -10,
              }}
              data={
                userProfile.state_distribution.map((group) => ({
                  id: group.state_group,
                  key: group.state_group,
                  value: group.state_count,
                  name: getStateGroupLabel(group.state_group),
                  color: STATE_GROUPS[group.state_group]?.color,
                })) ?? []
              }
              cells={userProfile.state_distribution.map((group) => ({
                key: group.state_group,
                fill: STATE_GROUPS[group.state_group]?.color,
              }))}
              showTooltip
              tooltipLabel={t("management.profile.stats.count")}
              paddingAngle={5}
              cornerRadius={4}
              innerRadius="50%"
              showLabel={false}
            />
            <div className="flex items-center">
              <div className="w-full space-y-4">
                {stateDistribution.map((group) => (
                  <div key={group.state_group} className="flex items-center justify-between gap-2 text-body-xs-regular">
                    <div className="flex items-center gap-1.5">
                      <div
                        className="h-2.5 w-2.5 rounded-xs"
                        style={{
                          backgroundColor:
                            STATE_GROUPS[group.state_group]?.color ?? "var(--background-color-accent-primary)",
                        }}
                      />
                      <div className="whitespace-nowrap">{getStateGroupLabel(group.state_group)}</div>
                    </div>
                    <div>{group.state_count}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <EmptyStateCompact
            assetKey="priority"
            assetClassName="size-20"
            title={t("workspace_empty_state.your_work_by_priority.title")}
          />
        )}
      </Card>
    </div>
  );
}
