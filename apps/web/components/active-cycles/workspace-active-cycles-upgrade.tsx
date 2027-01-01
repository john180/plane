/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import {
  AlertOctagonOutline,
  AnalyticsOutline,
  BarOutline,
  CircleDashedOutline,
  FolderOutline,
  SearchOutline,
} from "@makeplane/propel/icons";
// plane imports
import { useTranslation } from "@plane/i18n";
import { ContentWrapper } from "@plane/blocks/layout";
import { cn } from "@plane/utils";
// assets
import ctaL1Dark from "@/app/assets/workspace-active-cycles/cta-l-1-dark.webp?url";
import ctaL1Light from "@/app/assets/workspace-active-cycles/cta-l-1-light.webp?url";
import ctaR1Dark from "@/app/assets/workspace-active-cycles/cta-r-1-dark.webp?url";
import ctaR1Light from "@/app/assets/workspace-active-cycles/cta-r-1-light.webp?url";
import ctaR2Dark from "@/app/assets/workspace-active-cycles/cta-r-2-dark.webp?url";
import ctaR2Light from "@/app/assets/workspace-active-cycles/cta-r-2-light.webp?url";
// hooks
import { useUser } from "@/hooks/store/user";
import { WorkspaceActiveCyclesPreview } from "./workspace-active-cycles-preview";

export const WORKSPACE_ACTIVE_CYCLES_DETAILS = [
  {
    key: "10000_feet_view",
    icon: FolderOutline,
  },
  {
    key: "get_snapshot_of_each_active_cycle",
    icon: CircleDashedOutline,
  },
  {
    key: "compare_burndowns",
    icon: BarOutline,
  },
  {
    key: "quickly_see_make_or_break_issues",
    icon: AlertOctagonOutline,
  },
  {
    key: "zoom_into_cycles_that_need_attention",
    icon: SearchOutline,
  },
  {
    key: "stay_ahead_of_blockers",
    icon: AnalyticsOutline,
  },
];

export const WorkspaceActiveCyclesUpgrade = observer(function WorkspaceActiveCyclesUpgrade() {
  const { t, currentLocale } = useTranslation();
  // store hooks
  const {
    userProfile: { data: userProfile },
  } = useUser();

  const isDarkMode = userProfile?.theme.theme === "dark";
  const isZhCN = currentLocale === "zh-CN";

  return (
    <ContentWrapper className="gap-10">
      <div
        className={cn("item-center flex min-h-[25rem] justify-between rounded-xl", {
          "flex-col lg:flex-row": isZhCN,
          "bg-gradient-to-l from-[#CFCFCF] to-[#212121]": userProfile?.theme.theme === "dark",
          "bg-gradient-to-l from-[#3b5ec6] to-[#f5f7fe]": userProfile?.theme.theme === "light",
        })}
      >
        <div
          className={cn("relative flex flex-col justify-center gap-7 px-14 lg:w-1/2", {
            "px-6 py-8 sm:px-10 lg:px-14 lg:py-0": isZhCN,
          })}
        >
          <div className="flex max-w-64 flex-col gap-2">
            <h2 className="text-h4-semibold">{t("on_demand_snapshots_of_all_your_cycles")}</h2>
            <p className="text-body-sm-medium text-tertiary">{t("active_cycles_description")}</p>
          </div>
          <p className="w-fit rounded-md bg-surface-2 px-3 py-1.5 text-caption-sm-medium text-secondary">
            {t("common.disabled")}
          </p>
          <span className="absolute top-0 left-0" aria-hidden="true">
            <img
              src={isDarkMode ? ctaL1Dark : ctaL1Light}
              className="h-[125px] w-[125px] rounded-xl object-contain"
              alt=""
              aria-hidden="true"
            />
          </span>
        </div>
        {isZhCN ? (
          <WorkspaceActiveCyclesPreview isDarkMode={isDarkMode} />
        ) : (
          <div className="relative hidden w-1/2 lg:block">
            <span className="absolute right-0 bottom-0">
              <img
                src={isDarkMode ? ctaR1Dark : ctaR1Light}
                className="h-full w-full object-contain"
                alt={t("active_cycles_preview.images.progress_and_burndown_alt")}
              />
            </span>
            <span className="absolute right-1/2 -bottom-16 rounded-xl">
              <img
                src={isDarkMode ? ctaR2Dark : ctaR2Light}
                className="h-full w-full object-contain"
                alt={t("active_cycles_preview.images.high_priority_work_items_alt")}
              />
            </span>
          </div>
        )}
      </div>
      <div className="grid h-full grid-cols-1 gap-5 pb-8 lg:grid-cols-2 xl:grid-cols-3">
        {WORKSPACE_ACTIVE_CYCLES_DETAILS.map((item) => (
          <div key={item.key} className="flex min-h-32 w-full flex-col gap-2 rounded-md bg-layer-1 p-4">
            <div className="flex justify-between gap-2">
              <h3 className="font-medium">{t(item.key)}</h3>
              <item.icon className="text-blue-500 mt-1 h-4 w-4" />
            </div>
            <span className="text-body-xs-regular text-tertiary">{t(`${item.key}_description`)}</span>
          </div>
        ))}
      </div>
    </ContentWrapper>
  );
});
