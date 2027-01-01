/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { CyclesOutline, LabelsOutline, ModuleOutline, PagesOutline, ViewsOutline } from "@makeplane/propel/icons";
import { useTranslation } from "@plane/i18n";
import { cn } from "@plane/utils";
import { DemoBadge, getPreviewPalette } from "./preview-primitives";

export function NoProjectsPreview({ isDark = false }: { isDark?: boolean }) {
  const { t } = useTranslation();
  const p = getPreviewPalette(isDark);

  return (
    <div
      role="img"
      aria-label={t("product_previews.aria.no_projects")}
      className={cn(
        "pointer-events-none flex w-full max-w-[320px] items-center justify-center rounded-2xl border p-5 select-none",
        p.backdrop,
        p.border
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "shadow-sm w-full overflow-hidden rounded-xl border",
          p.window,
          isDark ? "border-[#3B82F6]/50" : "border-[#60A5FA]"
        )}
      >
        <div
          className={cn(
            "relative flex h-20 items-center justify-between px-4",
            isDark ? "bg-gradient-to-b from-[#1E293B] to-[#181C25]" : "bg-gradient-to-b from-[#EFF6FF] to-white"
          )}
        >
          <div className="mx-auto grid grid-cols-3 gap-0.5 opacity-60">
            <span className="h-2.5 w-2.5 rounded-xs bg-transparent" />
            <span className="h-2.5 w-2.5 rounded-xs bg-[#93C5FD]" />
            <span className="h-2.5 w-2.5 rounded-xs bg-[#93C5FD]" />
            <span className="h-2.5 w-2.5 rounded-xs bg-[#93C5FD]" />
            <span className="h-2.5 w-2.5 rounded-xs bg-[#60A5FA]" />
            <span className="h-2.5 w-2.5 rounded-xs bg-[#93C5FD]" />
            <span className="h-2.5 w-2.5 rounded-xs bg-transparent" />
            <span className="h-2.5 w-2.5 rounded-xs bg-[#93C5FD]" />
            <span className="h-2.5 w-2.5 rounded-xs bg-transparent" />
          </div>
          <div className="absolute top-2.5 right-2.5">
            <DemoBadge isDark={isDark} />
          </div>
        </div>
        <div className="px-4 pb-3.5">
          <div className="flex items-center gap-3">
            <span className={cn("h-8 w-8 shrink-0 rounded-full", isDark ? "bg-[#1E3A5F]" : "bg-[#DBEAFE]")} />
            <div className="min-w-0">
              <div className="truncate text-body-sm-semibold text-[#2563EB]">
                {t("product_previews.no_projects.card_title")}
              </div>
              <div className={cn("truncate text-caption-sm-regular", p.muted)}>
                {t("product_previews.no_projects.card_code")}
              </div>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-end gap-2.5 text-[#3B82F6]">
            <LabelsOutline className="h-3.5 w-3.5" aria-hidden="true" />
            <CyclesOutline className="h-3.5 w-3.5" aria-hidden="true" />
            <ModuleOutline className="h-3.5 w-3.5" aria-hidden="true" />
            <ViewsOutline className="h-3.5 w-3.5" aria-hidden="true" />
            <PagesOutline className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
        </div>
      </div>
    </div>
  );
}
