/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import React from "react";
import { useTranslation } from "@plane/i18n";
import { cn } from "@plane/utils";

type WorkspaceActiveCyclesPreviewProps = {
  isDarkMode: boolean;
};

type CycleStateId = "completed" | "started" | "unstarted" | "backlog";

const CYCLE_STATE_META: Record<
  CycleStateId,
  {
    labelKey: `workspace_projects.state.${CycleStateId}`;
    color: string;
    darkColor?: string;
  }
> = {
  completed: { labelKey: "workspace_projects.state.completed", color: "#3b82f6" },
  started: { labelKey: "workspace_projects.state.started", color: "#f59e0b" },
  unstarted: { labelKey: "workspace_projects.state.unstarted", color: "#f97316" },
  backlog: { labelKey: "workspace_projects.state.backlog", color: "#a1a1aa", darkColor: "#71717a" },
};

const STATE_ORDER: readonly CycleStateId[] = ["completed", "started", "unstarted", "backlog"];

const SAMPLE_CYCLE = {
  version: "V1.16",
  durationDays: 14,
  elapsedDays: 9,
  cancelledExcluded: 2,
  countsByState: {
    completed: 8,
    started: 6,
    unstarted: 4,
    backlog: 2,
  } satisfies Record<CycleStateId, number>,
} as const;

const PROGRESS_ROWS = STATE_ORDER.map((state) => ({
  state,
  count: SAMPLE_CYCLE.countsByState[state],
  labelKey: CYCLE_STATE_META[state].labelKey,
}));

const TOTAL_WORK_ITEMS = PROGRESS_ROWS.reduce((sum, row) => sum + row.count, 0);
const COMPLETED_WORK_ITEMS = SAMPLE_CYCLE.countsByState.completed;
const PENDING_WORK_ITEMS = TOTAL_WORK_ITEMS - COMPLETED_WORK_ITEMS;
const DAYS_LEFT = SAMPLE_CYCLE.durationDays - SAMPLE_CYCLE.elapsedDays;

const BURNDOWN_POINTS = [
  { day: 0, remaining: TOTAL_WORK_ITEMS },
  { day: 3, remaining: TOTAL_WORK_ITEMS - 2 },
  { day: 6, remaining: TOTAL_WORK_ITEMS - 5 },
  { day: SAMPLE_CYCLE.elapsedDays, remaining: PENDING_WORK_ITEMS },
] as const;

const HIGH_PRIORITY_ROWS: readonly {
  code: string;
  titleKey:
    | "active_cycles_preview.high_priority.items.catalog_upgrade"
    | "active_cycles_preview.high_priority.items.api_integration"
    | "active_cycles_preview.high_priority.items.release_regression";
  state: CycleStateId;
  urgent: boolean;
}[] = [
  {
    code: "DEMO-1",
    titleKey: "active_cycles_preview.high_priority.items.catalog_upgrade",
    state: "unstarted",
    urgent: true,
  },
  {
    code: "DEMO-2",
    titleKey: "active_cycles_preview.high_priority.items.api_integration",
    state: "started",
    urgent: true,
  },
  {
    code: "DEMO-3",
    titleKey: "active_cycles_preview.high_priority.items.release_regression",
    state: "started",
    urgent: false,
  },
];

const CHART_BOUNDS = {
  width: 180,
  height: 82,
  left: 22,
  right: 174,
  top: 10,
  bottom: 72,
} as const;

function toChartX(day: number): number {
  const span = CHART_BOUNDS.right - CHART_BOUNDS.left;
  return Number((CHART_BOUNDS.left + (day / SAMPLE_CYCLE.durationDays) * span).toFixed(1));
}

function toChartY(remaining: number): number {
  const span = CHART_BOUNDS.bottom - CHART_BOUNDS.top;
  return Number((CHART_BOUNDS.bottom - (remaining / TOTAL_WORK_ITEMS) * span).toFixed(1));
}

const Y_AXIS_TICKS = [TOTAL_WORK_ITEMS, Math.round(TOTAL_WORK_ITEMS / 2), 0].map((value) => ({
  value,
  y: toChartY(value),
}));

const BURNDOWN_COORDS = BURNDOWN_POINTS.map((point) => ({
  x: toChartX(point.day),
  y: toChartY(point.remaining),
}));

const BURNDOWN_LINE_PATH = BURNDOWN_COORDS.map(
  (point, index) => `${index === 0 ? "M" : "L"}${point.x} ${point.y}`
).join(" ");

const CURRENT_POINT = BURNDOWN_COORDS[BURNDOWN_COORDS.length - 1];

const BURNDOWN_AREA_PATH = `${BURNDOWN_LINE_PATH} L${CURRENT_POINT.x} ${CHART_BOUNDS.bottom} L${CHART_BOUNDS.left} ${CHART_BOUNDS.bottom} Z`;

const HIGHLIGHT_LEFT_PERCENT = `${Math.round((CURRENT_POINT.x / CHART_BOUNDS.width) * 100)}%`;

type PreviewTheme = {
  cardSurface: string;
  innerCardSurface: string;
  subtleText: string;
  mutedBadge: string;
  iconAccent: string;
  sampleBadge: string;
  barTrack: string;
  axisStroke: string;
  axisText: string;
  idealStroke: string;
  guideStroke: string;
  areaOpacity: string;
  highlightBadge: string;
  floatingShadow: string;
  highPriorityStyle: React.CSSProperties;
  viewMoreText: string;
};

function getPreviewTheme(isDarkMode: boolean): PreviewTheme {
  if (isDarkMode) {
    return {
      cardSurface: "border-[#2e2e32] bg-[#18181b] text-[#f4f4f5]",
      innerCardSurface: "border-[#2c2c30] bg-[#1e1e22]",
      subtleText: "text-[#a1a1aa]",
      mutedBadge: "border-[#323238] bg-[#242429] text-[#d4d4d8]",
      iconAccent: "bg-[#2563eb]/20 text-[#93c5fd]",
      sampleBadge: "border-[#3b82f6]/30 bg-[#2563eb]/15 text-[#93c5fd]",
      barTrack: "bg-[#3f3f46]",
      axisStroke: "#3f3f46",
      axisText: "#a1a1aa",
      idealStroke: "#71717a",
      guideStroke: "#52525b",
      areaOpacity: "0.28",
      highlightBadge: "bg-[#3f3f46] text-[#f4f4f5]",
      floatingShadow: "0 0 0 4px rgba(82, 82, 91, 0.45), 0 8px 20px rgba(0, 0, 0, 0.35)",
      highPriorityStyle: {
        backgroundColor: "rgba(249, 115, 22, 0.18)",
        border: "1px solid rgba(249, 115, 22, 0.4)",
        color: "#f97316",
      },
      viewMoreText: "text-[#60a5fa]",
    };
  }

  return {
    cardSurface: "border-[#e5e7eb] bg-[#ffffff] text-[#111827]",
    innerCardSurface: "border-[#e5e7eb] bg-[#fafafa]",
    subtleText: "text-[#6b7280]",
    mutedBadge: "border-[#e5e7eb] bg-[#f9fafb] text-[#4b5563]",
    iconAccent: "bg-[#eff6ff] text-[#2563eb]",
    sampleBadge: "border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]",
    barTrack: "bg-[#e5e7eb]",
    axisStroke: "#cbd5e1",
    axisText: "#64748b",
    idealStroke: "#94a3b8",
    guideStroke: "#cbd5e1",
    areaOpacity: "0.22",
    highlightBadge: "bg-[#e5e7eb] text-[#374151]",
    floatingShadow: "0 0 0 4px rgba(147, 197, 253, 0.45), 0 8px 20px rgba(30, 64, 175, 0.12)",
    highPriorityStyle: {
      backgroundColor: "#fff7ed",
      border: "1px solid #fed7aa",
      color: "#f97316",
    },
    viewMoreText: "text-[#2563eb]",
  };
}

function getStateColor(state: CycleStateId, isDarkMode: boolean): string {
  const meta = CYCLE_STATE_META[state];
  return isDarkMode && meta.darkColor ? meta.darkColor : meta.color;
}

type PreviewSectionProps = {
  isDarkMode: boolean;
  theme: PreviewTheme;
};

function PreviewProgressCard({ isDarkMode, theme }: PreviewSectionProps) {
  const { t } = useTranslation();

  return (
    <div className={cn("flex min-w-0 flex-col gap-2 rounded-lg border p-2.5", theme.innerCardSurface)}>
      <div className="flex items-center justify-between gap-2 text-caption-sm-medium">
        <span className="shrink-0 font-semibold">{t("project_cycles.active_cycle.progress")}</span>
        <span className={cn("truncate text-right text-caption-sm-regular tabular-nums", theme.subtleText)}>
          {t("active_cycles_preview.closed_ratio", { completed: COMPLETED_WORK_ITEMS, total: TOTAL_WORK_ITEMS })}
        </span>
      </div>

      <div aria-hidden="true" className={cn("flex h-2 w-full overflow-hidden rounded-full", theme.barTrack)}>
        {PROGRESS_ROWS.map((row) => (
          <span
            key={row.state}
            style={{
              width: `${(row.count / TOTAL_WORK_ITEMS) * 100}%`,
              backgroundColor: getStateColor(row.state, isDarkMode),
            }}
            className="h-full"
          />
        ))}
      </div>

      <div className="flex flex-col gap-1">
        {PROGRESS_ROWS.map((row) => (
          <div key={row.state} className="flex items-center justify-between gap-2 text-caption-sm-regular">
            <span className="flex min-w-0 items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: getStateColor(row.state, isDarkMode) }}
              />
              <span className="truncate">{t(row.labelKey)}</span>
            </span>
            <span className={cn("shrink-0 tabular-nums", theme.subtleText)}>
              {t("active_cycles_preview.work_item_count", { count: row.count })}
            </span>
          </div>
        ))}
      </div>

      <p className={cn("pt-0.5 text-caption-sm-regular leading-snug", theme.subtleText)}>
        {t("reporting.cycles.cancelled_excluded", { count: SAMPLE_CYCLE.cancelledExcluded })}
      </p>
    </div>
  );
}

function PreviewBurndownCard({ theme }: Pick<PreviewSectionProps, "theme">) {
  const { t } = useTranslation();

  return (
    <div className={cn("flex min-w-0 flex-col justify-between gap-2 rounded-lg border p-2.5", theme.innerCardSurface)}>
      <div className="flex flex-col gap-1.5">
        <span className="text-caption-sm-medium font-semibold">{t("active_cycles_preview.burndown.title")}</span>
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-caption-sm-regular">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: "#94a3b8" }} />
              <span className={theme.subtleText}>{t("active_cycles_preview.burndown.ideal")}</span>
            </span>
            <span className="flex items-center gap-1">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: "#3b82f6" }} />
              <span className={theme.subtleText}>{t("reporting.gantt.current")}</span>
            </span>
          </div>
          <span className={cn("truncate tabular-nums", theme.subtleText)}>
            {t("active_cycles_preview.burndown.pending_count", { count: PENDING_WORK_ITEMS })}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <div className="relative">
          <svg
            viewBox={`0 0 ${CHART_BOUNDS.width} ${CHART_BOUNDS.height}`}
            className="h-[82px] w-full overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="active-cycles-preview-area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity={theme.areaOpacity} />
                <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
              </linearGradient>
            </defs>
            <line
              x1={CHART_BOUNDS.left}
              y1={CHART_BOUNDS.top - 2}
              x2={CHART_BOUNDS.left}
              y2={CHART_BOUNDS.bottom}
              stroke={theme.axisStroke}
              strokeWidth="1"
            />
            <line
              x1={CHART_BOUNDS.left}
              y1={CHART_BOUNDS.bottom}
              x2={CHART_BOUNDS.right}
              y2={CHART_BOUNDS.bottom}
              stroke={theme.axisStroke}
              strokeWidth="1"
            />
            {Y_AXIS_TICKS.map((tick) => (
              <text
                key={tick.value}
                x={CHART_BOUNDS.left - 5}
                y={tick.y + 3}
                textAnchor="end"
                fontSize="8"
                fill={theme.axisText}
              >
                {tick.value}
              </text>
            ))}
            <line
              x1={CHART_BOUNDS.left}
              y1={CHART_BOUNDS.top}
              x2={CHART_BOUNDS.right}
              y2={CHART_BOUNDS.bottom}
              stroke={theme.idealStroke}
              strokeWidth="1.25"
              strokeDasharray="4 3"
            />
            <path d={BURNDOWN_AREA_PATH} fill="url(#active-cycles-preview-area)" />
            <path d={BURNDOWN_LINE_PATH} fill="none" stroke="#3b82f6" strokeWidth="1.75" />
            <line
              x1={CURRENT_POINT.x}
              y1={CURRENT_POINT.y}
              x2={CURRENT_POINT.x}
              y2={CHART_BOUNDS.bottom}
              stroke={theme.guideStroke}
              strokeWidth="1"
              strokeDasharray="2 2"
            />
            <circle cx={CURRENT_POINT.x} cy={CURRENT_POINT.y} r="2.75" fill="#3b82f6" />
          </svg>
          <span
            className={cn(
              "absolute top-0 -translate-x-1/2 rounded px-1.5 py-0.5 text-caption-sm-medium whitespace-nowrap",
              theme.highlightBadge
            )}
            style={{ left: HIGHLIGHT_LEFT_PERCENT }}
          >
            {t("active_cycles_preview.burndown.date_highlight")}
          </span>
        </div>

        <div className={cn("flex justify-between pl-5 text-caption-sm-regular", theme.subtleText)}>
          <span>{t("active_cycles_preview.burndown.date_start")}</span>
          <span>{t("active_cycles_preview.burndown.date_mid")}</span>
          <span>{t("active_cycles_preview.burndown.date_end")}</span>
        </div>
      </div>
    </div>
  );
}

function PriorityBadge({ urgent, highPriorityStyle }: { urgent: boolean; highPriorityStyle: React.CSSProperties }) {
  return (
    <span
      aria-hidden="true"
      className="flex h-4 w-4 shrink-0 items-center justify-center rounded"
      style={urgent ? { backgroundColor: "#dc2626", color: "#ffffff" } : highPriorityStyle}
    >
      {urgent ? (
        <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none">
          <path d="M6 3V6.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="6" cy="9" r="0.8" fill="currentColor" />
        </svg>
      ) : (
        <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="currentColor">
          <rect x="2" y="7" width="1.8" height="3" rx="0.5" />
          <rect x="5.1" y="5" width="1.8" height="5" rx="0.5" />
          <rect x="8.2" y="2.5" width="1.8" height="7.5" rx="0.5" />
        </svg>
      )}
    </span>
  );
}

function PreviewHighPriorityCard({ isDarkMode, theme }: PreviewSectionProps) {
  const { t } = useTranslation();

  return (
    <div
      className={cn(
        "shadow-md flex min-w-0 flex-col gap-2 rounded-xl border p-3 lg:-mt-6 lg:-ml-4 lg:w-[82%] lg:self-start",
        theme.cardSurface
      )}
      style={{ boxShadow: theme.floatingShadow }}
    >
      <span className="text-body-xs-semibold">{t("active_cycles_preview.high_priority.title")}</span>

      <div className="flex flex-col gap-1.5">
        {HIGH_PRIORITY_ROWS.map((item) => {
          const stateMeta = CYCLE_STATE_META[item.state];
          const stateColor = getStateColor(item.state, isDarkMode);

          return (
            <div key={item.code} className="flex min-w-0 items-center justify-between gap-2 text-caption-sm-regular">
              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                <PriorityBadge urgent={item.urgent} highPriorityStyle={theme.highPriorityStyle} />
                <span className={cn("font-mono shrink-0 tabular-nums", theme.subtleText)}>{item.code}</span>
                <span className="truncate text-caption-sm-medium">{t(item.titleKey)}</span>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-caption-sm-regular",
                    theme.mutedBadge
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: stateColor }}
                  />
                  <span>{t(stateMeta.labelKey)}</span>
                </span>
                <span
                  className={cn(
                    "hidden items-center gap-1 rounded border px-1.5 py-0.5 text-caption-sm-regular sm:inline-flex",
                    theme.mutedBadge
                  )}
                >
                  <span>{t("active_cycles_preview.high_priority.sample_date")}</span>
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <span className={cn("pt-0.5 text-center text-caption-sm-medium", theme.viewMoreText)}>
        {t("active_cycles_preview.high_priority.view_more")}
      </span>
    </div>
  );
}

export function WorkspaceActiveCyclesPreview({ isDarkMode }: WorkspaceActiveCyclesPreviewProps) {
  const { t } = useTranslation();
  const theme = getPreviewTheme(isDarkMode);

  return (
    <div
      role="region"
      aria-label={t("active_cycles_preview.region_label")}
      data-testid="active-cycles-localized-preview"
      className="pointer-events-none relative flex w-full min-w-0 flex-col gap-3 p-4 select-none lg:w-1/2 lg:py-5 lg:pr-5 lg:pl-2"
    >
      <div className={cn("shadow-sm flex min-w-0 flex-col gap-3 rounded-xl border p-3.5", theme.cardSurface)}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-md", theme.iconAccent)}
            >
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none">
                <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
                <path d="M8 2.5A5.5 5.5 0 0 1 13.5 8H8V2.5Z" fill="currentColor" />
              </svg>
            </span>
            <span className="truncate text-body-sm-semibold">{t("active_cycles_preview.sample_project_name")}</span>
          </div>
          <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-caption-sm-medium", theme.sampleBadge)}>
            {t("active_cycles_preview.sample_badge")}
          </span>
        </div>

        <div
          className={cn(
            "flex flex-wrap items-center gap-2 rounded-lg border px-2.5 py-1.5 text-body-xs-regular",
            theme.innerCardSurface
          )}
        >
          <span
            aria-hidden="true"
            className="inline-block h-3 w-3 shrink-0 rounded-full"
            style={{
              border: `2px solid ${CYCLE_STATE_META.started.color}`,
              background: `linear-gradient(90deg, ${CYCLE_STATE_META.started.color} 50%, transparent 50%)`,
            }}
          />
          <span className="text-body-xs-semibold">{SAMPLE_CYCLE.version}</span>
          <span className={theme.subtleText}>{t("active_cycles_preview.days_left", { count: DAYS_LEFT })}</span>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-2">
          <PreviewProgressCard isDarkMode={isDarkMode} theme={theme} />
          <PreviewBurndownCard theme={theme} />
        </div>
      </div>

      <PreviewHighPriorityCard isDarkMode={isDarkMode} theme={theme} />
    </div>
  );
}
