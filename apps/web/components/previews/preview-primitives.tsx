/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type React from "react";
import { useTranslation } from "@plane/i18n";
import { cn } from "@plane/utils";

export type TPreviewVariant = "tour" | "empty-state";

export type TPreviewPalette = {
  backdrop: string;
  window: string;
  card: string;
  inset: string;
  border: string;
  divider: string;
  heading: string;
  body: string;
  muted: string;
  pill: string;
  pillAccent: string;
  pillSuccess: string;
  pillWarning: string;
  pillDanger: string;
  track: string;
};

const LIGHT_PALETTE: TPreviewPalette = {
  backdrop: "bg-[#EEF2F8]",
  window: "bg-white",
  card: "bg-[#F9FAFB]",
  inset: "bg-white/95",
  border: "border-[#E4E7EC]",
  divider: "border-[#EAECF0]",
  heading: "text-[#101828]",
  body: "text-[#344054]",
  muted: "text-[#667085]",
  pill: "bg-[#F2F4F7] text-[#344054] border-[#E4E7EC]",
  pillAccent: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]",
  pillSuccess: "bg-[#ECFDF3] text-[#027A48] border-[#A6F4C5]",
  pillWarning: "bg-[#FFFAEB] text-[#B54708] border-[#FEDF89]",
  pillDanger: "bg-[#FEF3F2] text-[#B42318] border-[#FECDCA]",
  track: "bg-[#E4E7EC]",
};

const DARK_PALETTE: TPreviewPalette = {
  backdrop: "bg-[#111827]",
  window: "bg-[#181C25]",
  card: "bg-[#1F2430]",
  inset: "bg-[#1C212D]/95",
  border: "border-[#2D3546]",
  divider: "border-[#2A3142]",
  heading: "text-[#F3F4F6]",
  body: "text-[#D1D5DB]",
  muted: "text-[#9CA3AF]",
  pill: "bg-[#262C3A] text-[#D1D5DB] border-[#353D4F]",
  pillAccent: "bg-[#1E3A5F] text-[#93C5FD] border-[#2B4F81]",
  pillSuccess: "bg-[#0F2E22] text-[#6EE7B7] border-[#1B4D3A]",
  pillWarning: "bg-[#362610] text-[#FCD34D] border-[#593E18]",
  pillDanger: "bg-[#3A191B] text-[#FCA5A5] border-[#61272B]",
  track: "bg-[#2E3647]",
};

export function getPreviewPalette(isDark: boolean): TPreviewPalette {
  return isDark ? DARK_PALETTE : LIGHT_PALETTE;
}

export function DemoBadge({ isDark }: { isDark: boolean }) {
  const { t } = useTranslation();
  const palette = getPreviewPalette(isDark);

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border px-1.5 py-0.5 text-caption-sm-medium leading-none",
        palette.pillAccent
      )}
    >
      {t("product_previews.demo_badge")}
    </span>
  );
}

export function ProgressTrack({
  percent,
  isDark,
  colorClass,
}: {
  percent: number;
  isDark: boolean;
  colorClass?: string;
}) {
  const palette = getPreviewPalette(isDark);

  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full", palette.track)}>
      <div
        className={cn("h-full rounded-full", colorClass ?? "bg-[#2563EB]")}
        style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
      />
    </div>
  );
}

type TPreviewFrameProps = {
  ariaLabel: string;
  variant: TPreviewVariant;
  isDark: boolean;
  darkBackdrop?: boolean;
  children: React.ReactNode;
};

export function PreviewFrame({ ariaLabel, variant, isDark, darkBackdrop = false, children }: TPreviewFrameProps) {
  const palette = getPreviewPalette(isDark);
  const isTour = variant === "tour";
  const frameBg = isTour
    ? "bg-transparent"
    : darkBackdrop
      ? isDark
        ? "bg-[#15203B]"
        : "bg-[#23325B]"
      : palette.backdrop;

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      className={cn(
        "pointer-events-none overflow-hidden select-none",
        isTour
          ? "flex h-full w-full items-end px-3 pt-3 sm:px-4 sm:pt-4"
          : cn("relative w-full rounded-xl border p-3 sm:p-5", palette.border, frameBg)
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "shadow-sm relative w-full overflow-hidden border",
          palette.window,
          palette.border,
          isTour ? "h-full rounded-t-lg border-b-0" : "rounded-lg"
        )}
      >
        {children}
      </div>
    </div>
  );
}
