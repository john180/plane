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

const PROGRESS_ROWS = [
  { key: "workspace_projects.state.completed", count: 13, color: "#3b82f6", barWidth: "33.3%" },
  { key: "workspace_projects.state.started", count: 13, color: "#fbbf24", barWidth: "33.3%" },
  { key: "workspace_projects.state.unstarted", count: 5, color: "#fb923c", barWidth: "12.8%" },
  { key: "workspace_projects.state.backlog", count: 8, color: "#d4d4d8", darkColor: "#52525b", barWidth: "20.6%" },
] as const;

const HIGH_PRIORITY_ROWS = [
  {
    code: "DEMO-1",
    titleKey: "active_cycles_preview.high_priority.items.catalog_upgrade",
    statusKey: "active_cycles_preview.high_priority.status_todo",
    urgent: true,
    statusDotColor: "#f59e0b",
  },
  {
    code: "DEMO-2",
    titleKey: "active_cycles_preview.high_priority.items.api_integration",
    statusKey: "project_cycles.status.in_progress",
    urgent: true,
    statusDotColor: "#10b981",
  },
  {
    code: "DEMO-3",
    titleKey: "active_cycles_preview.high_priority.items.release_regression",
    statusKey: "project_cycles.status.in_progress",
    urgent: false,
    statusDotColor: "#f59e0b",
  },
] as const;

export function WorkspaceActiveCyclesPreview({ isDarkMode }: WorkspaceActiveCyclesPreviewProps) {
  const { t } = useTranslation();

  const cardSurface = isDarkMode
    ? "border-[#2e2e32] bg-[#18181b] text-[#f4f4f5]"
    : "border-[#e5e7eb] bg-[#ffffff] text-[#111827]";
  const innerCardSurface = isDarkMode ? "border-[#2c2c30] bg-[#1e1e22]" : "border-[#e5e7eb] bg-[#fafafa]";
  const subtleText = isDarkMode ? "text-[#a1a1aa]" : "text-[#6b7280]";
  const mutedBadge = isDarkMode
    ? "border-[#323238] bg-[#242429] text-[#d4d4d8]"
    : "border-[#e5e7eb] bg-[#f9fafb] text-[#4b5563]";

  return (
    <div
      role="region"
      aria-label={t("active_cycles_preview.region_label")}
      data-testid="active-cycles-localized-preview"
      className="pointer-events-none relative flex w-full min-w-0 flex-col gap-3 p-4 select-none lg:w-1/2 lg:py-5 lg:pr-5 lg:pl-2"
    >
      {/* Main cycle progress & burndown preview card */}
      <div className={cn("shadow-sm flex min-w-0 flex-col gap-3 rounded-xl border p-3.5", cardSurface)}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className={cn(
                "flex h-5 w-5 shrink-0 items-center justify-center rounded-md",
                isDarkMode ? "bg-[#2563eb]/20 text-[#93c5fd]" : "bg-[#eff6ff] text-[#2563eb]"
              )}
            >
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none">
                <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
                <path d="M8 2.5A5.5 5.5 0 0 1 13.5 8H8V2.5Z" fill="currentColor" />
              </svg>
            </span>
            <span className="truncate text-body-sm-semibold">{t("active_cycles_preview.sample_project_name")}</span>
          </div>
          <span
            className={cn(
              "shrink-0 rounded-full border px-2 py-0.5 text-caption-sm-medium",
              isDarkMode
                ? "border-[#3b82f6]/30 bg-[#2563eb]/15 text-[#93c5fd]"
                : "border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]"
            )}
          >
            {t("active_cycles_preview.sample_badge")}
          </span>
        </div>

        <div
          className={cn(
            "flex flex-wrap items-center gap-2 rounded-lg border px-2.5 py-1.5 text-body-xs-regular",
            innerCardSurface
          )}
        >
          <span
            aria-hidden="true"
            className="inline-block h-3 w-3 shrink-0 rounded-full"
            style={{
              border: "2px solid #f59e0b",
              background: "linear-gradient(90deg, #f59e0b 50%, transparent 50%)",
            }}
          />
          <span className="text-body-xs-semibold">V1.16</span>
          <span className={subtleText}>{t("active_cycles_preview.days_left", { count: 5 })}</span>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-2">
          {/* Progress sub-card */}
          <div className={cn("flex min-w-0 flex-col gap-2 rounded-lg border p-2.5", innerCardSurface)}>
            <div className="flex items-center justify-between gap-2 text-caption-sm-medium">
              <span className="shrink-0 font-semibold">{t("project_cycles.active_cycle.progress")}</span>
              <span className={cn("truncate text-right text-caption-sm-regular", subtleText)}>
                {t("active_cycles_preview.closed_ratio", { completed: 13, total: 39 })}
              </span>
            </div>

            <div
              aria-hidden="true"
              className={cn(
                "flex h-2 w-full overflow-hidden rounded-full",
                isDarkMode ? "bg-[#3f3f46]" : "bg-[#e5e7eb]"
              )}
            >
              {PROGRESS_ROWS.map((row) => (
                <span
                  key={row.key}
                  style={{
                    width: row.barWidth,
                    backgroundColor: "darkColor" in row && isDarkMode ? row.darkColor : row.color,
                  }}
                  className="h-full"
                />
              ))}
            </div>

            <div className="flex flex-col gap-1">
              {PROGRESS_ROWS.map((row) => (
                <div key={row.key} className="flex items-center justify-between gap-2 text-caption-sm-regular">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor: "darkColor" in row && isDarkMode ? row.darkColor : row.color,
                      }}
                    />
                    <span className="truncate">{t(row.key)}</span>
                  </span>
                  <span className={cn("shrink-0 tabular-nums", subtleText)}>
                    {t("active_cycles_preview.work_item_count", { count: row.count })}
                  </span>
                </div>
              ))}
            </div>

            <p className={cn("pt-0.5 text-caption-sm-regular leading-snug", subtleText)}>
              {t("reporting.cycles.cancelled_excluded", { count: 2 })}
            </p>
          </div>

          {/* Burndown sub-card */}
          <div className={cn("flex min-w-0 flex-col justify-between gap-2 rounded-lg border p-2.5", innerCardSurface)}>
            <div className="flex flex-col gap-1.5">
              <span className="text-caption-sm-medium font-semibold">
                {t("project_cycles.active_cycle.issue_burndown")}
              </span>
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-caption-sm-regular">
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: "#94a3b8" }}
                    />
                    <span className={subtleText}>{t("active_cycles_preview.burndown.ideal")}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: "#3b82f6" }}
                    />
                    <span className={subtleText}>{t("reporting.gantt.current")}</span>
                  </span>
                </div>
                <span className={cn("truncate", subtleText)}>
                  {t("active_cycles_preview.burndown.pending_count", { count: 2 })}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <div className="relative">
                <svg viewBox="0 0 180 82" className="h-[82px] w-full overflow-visible" aria-hidden="true">
                  <defs>
                    <linearGradient id="active-cycles-preview-area" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3b82f6" stopOpacity={isDarkMode ? "0.28" : "0.22"} />
                      <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <line x1="18" y1="8" x2="18" y2="72" stroke={isDarkMode ? "#3f3f46" : "#cbd5e1"} strokeWidth="1" />
                  <line x1="18" y1="72" x2="174" y2="72" stroke={isDarkMode ? "#3f3f46" : "#cbd5e1"} strokeWidth="1" />
                  <text x="12" y="12" textAnchor="end" fontSize="8" fill={isDarkMode ? "#a1a1aa" : "#64748b"}>
                    1
                  </text>
                  <text x="12" y="42" textAnchor="end" fontSize="8" fill={isDarkMode ? "#a1a1aa" : "#64748b"}>
                    0.5
                  </text>
                  <text x="12" y="74" textAnchor="end" fontSize="8" fill={isDarkMode ? "#a1a1aa" : "#64748b"}>
                    0
                  </text>
                  <line
                    x1="18"
                    y1="10"
                    x2="172"
                    y2="72"
                    stroke={isDarkMode ? "#71717a" : "#94a3b8"}
                    strokeWidth="1.25"
                    strokeDasharray="4 3"
                  />
                  <path d="M18 10 L54 10 C64 10 70 17 78 24 L78 72 L18 72 Z" fill="url(#active-cycles-preview-area)" />
                  <path d="M18 10 L54 10 C64 10 70 17 78 24" fill="none" stroke="#3b82f6" strokeWidth="1.75" />
                  <line
                    x1="78"
                    y1="24"
                    x2="78"
                    y2="72"
                    stroke={isDarkMode ? "#52525b" : "#cbd5e1"}
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                  <circle cx="78" cy="24" r="2.75" fill="#3b82f6" />
                </svg>
                <span
                  className={cn(
                    "absolute top-0 left-[38%] rounded px-1.5 py-0.5 text-caption-sm-medium",
                    isDarkMode ? "bg-[#3f3f46] text-[#f4f4f5]" : "bg-[#e5e7eb] text-[#374151]"
                  )}
                >
                  {t("active_cycles_preview.burndown.date_highlight")}
                </span>
              </div>

              <div className={cn("flex justify-between pl-4 text-caption-sm-regular", subtleText)}>
                <span>{t("active_cycles_preview.burndown.date_start")}</span>
                <span>{t("active_cycles_preview.burndown.date_mid")}</span>
                <span>{t("active_cycles_preview.burndown.date_end")}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* High priority work items preview card */}
      <div
        className={cn(
          "shadow-md flex min-w-0 flex-col gap-2 rounded-xl border p-3 lg:-mt-6 lg:-ml-4 lg:w-[82%] lg:self-start",
          cardSurface
        )}
        style={{
          boxShadow: isDarkMode
            ? "0 0 0 4px rgba(82, 82, 91, 0.45), 0 8px 20px rgba(0, 0, 0, 0.35)"
            : "0 0 0 4px rgba(147, 197, 253, 0.45), 0 8px 20px rgba(30, 64, 175, 0.12)",
        }}
      >
        <span className="text-body-xs-semibold">{t("active_cycles_preview.high_priority.title")}</span>

        <div className="flex flex-col gap-1.5">
          {HIGH_PRIORITY_ROWS.map((item) => (
            <div key={item.code} className="flex min-w-0 items-center justify-between gap-2 text-caption-sm-regular">
              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded"
                  style={
                    item.urgent
                      ? { backgroundColor: "#dc2626", color: "#ffffff" }
                      : {
                          backgroundColor: isDarkMode ? "rgba(249, 115, 22, 0.18)" : "#fff7ed",
                          border: isDarkMode ? "1px solid rgba(249, 115, 22, 0.4)" : "1px solid #fed7aa",
                          color: "#f97316",
                        }
                  }
                >
                  {item.urgent ? (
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
                <span className={cn("font-mono shrink-0 tabular-nums", subtleText)}>{item.code}</span>
                <span className="truncate text-caption-sm-medium">{t(item.titleKey)}</span>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-caption-sm-regular",
                    mutedBadge
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{
                      border: `1.5px solid ${item.statusDotColor}`,
                      backgroundColor: `${item.statusDotColor}33`,
                    }}
                  />
                  <span>{t(item.statusKey)}</span>
                </span>
                <span
                  className={cn(
                    "hidden items-center gap-1 rounded border px-1.5 py-0.5 text-caption-sm-regular sm:inline-flex",
                    mutedBadge
                  )}
                >
                  <span>{t("active_cycles_preview.high_priority.sample_date")}</span>
                </span>
              </div>
            </div>
          ))}
        </div>

        <span
          className={cn("pt-0.5 text-center text-caption-sm-medium", isDarkMode ? "text-[#60a5fa]" : "text-[#2563eb]")}
        >
          {t("active_cycles_preview.high_priority.view_more")}
        </span>
      </div>
    </div>
  );
}
