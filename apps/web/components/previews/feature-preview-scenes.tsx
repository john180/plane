/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useTranslation } from "@plane/i18n";
import { cn } from "@plane/utils";
import { DemoBadge, getPreviewPalette, ProgressTrack } from "./preview-primitives";
import type { TPreviewVariant } from "./preview-primitives";

type TSceneProps = {
  variant: TPreviewVariant;
  isDark: boolean;
};

export function WorkItemsPreviewScene({ isDark }: TSceneProps) {
  const { t } = useTranslation();
  const p = getPreviewPalette(isDark);

  const columns = [
    {
      name: t("product_previews.work_items.column_idea"),
      count: "9",
      dot: "bg-[#8B5CF6]",
      items: [
        {
          code: "DEMO-43",
          title: t("product_previews.work_items.item_one_title"),
          tag: t("product_previews.work_items.label_q2"),
          date: t("product_previews.work_items.date_one"),
        },
        {
          code: "DEMO-8",
          title: t("product_previews.work_items.item_two_title"),
          tag: t("product_previews.work_items.label_q2"),
          date: t("product_previews.work_items.date_two"),
        },
      ],
    },
    {
      name: t("product_previews.work_items.column_todo"),
      count: "10",
      dot: "bg-[#64748B]",
      items: [
        {
          code: "DEMO-14",
          title: t("product_previews.work_items.item_three_title"),
          tag: t("product_previews.work_items.label_q3"),
          date: t("product_previews.work_items.date_two"),
        },
        {
          code: "DEMO-49",
          title: t("product_previews.work_items.item_four_title"),
          tag: t("product_previews.work_items.label_q3"),
          date: t("product_previews.work_items.date_one"),
        },
      ],
    },
  ];

  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex items-center justify-between gap-2 border-b px-3 py-2", p.divider)}>
        <div className="flex min-w-0 items-center gap-1.5 text-body-xs-regular">
          <span className={cn("truncate font-medium", p.heading)}>{t("product_previews.project_name")}</span>
          <span className={p.muted}>/</span>
          <span className={cn("shrink-0 font-semibold", p.heading)}>{t("common.work_items")}</span>
          <span className={cn("rounded-full border px-1.5 py-0.5 text-caption-sm-regular leading-none", p.pillAccent)}>
            {t("common.access.public")}
          </span>
        </div>
        <DemoBadge isDark={isDark} />
      </div>
      <div className="grid flex-1 grid-cols-1 gap-2.5 p-2.5 sm:grid-cols-2">
        {columns.map((column) => (
          <div key={column.name} className="flex min-w-0 flex-col gap-1.5">
            <div className="flex items-center gap-1.5 text-body-xs-regular">
              <span className={cn("h-2 w-2 shrink-0 rounded-full", column.dot)} />
              <span className={cn("truncate font-semibold", p.heading)}>{column.name}</span>
              <span className={cn("text-caption-sm-regular", p.muted)}>{column.count}</span>
            </div>
            {column.items.map((item) => (
              <div key={item.code} className={cn("rounded-md border p-2", p.card, p.border)}>
                <div className={cn("text-caption-sm-medium", p.muted)}>{item.code}</div>
                <div className={cn("mt-0.5 truncate text-body-xs-medium", p.heading)}>{item.title}</div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1">
                  <span className={cn("rounded border px-1 py-0.5 text-caption-sm-regular leading-none", p.pill)}>
                    {column.name}
                  </span>
                  <span className={cn("rounded border px-1 py-0.5 text-caption-sm-regular leading-none", p.pillAccent)}>
                    {item.tag}
                  </span>
                  <span className={cn("truncate text-caption-sm-regular", p.muted)}>{item.date}</span>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CyclesPreviewScene({ variant, isDark }: TSceneProps) {
  const { t } = useTranslation();
  const p = getPreviewPalette(isDark);
  const isEmptyState = variant === "empty-state";

  const tabs = [
    t("common.all"),
    t("product_previews.cycles.tab_active"),
    t("product_previews.cycles.tab_upcoming"),
    t("common.completed"),
    t("product_previews.cycles.tab_drafts"),
  ];

  const cards = [
    {
      name: t("product_previews.cycles.cycle_one_name"),
      badge: t("product_previews.cycles.days_left", { count: 5 }),
      badgeStyle: p.pillWarning,
      ratio: t("product_previews.cycles.work_items_ratio", { completed: 16, total: 23 }),
      date: t("product_previews.cycles.date_range_short"),
      percent: 68,
    },
    {
      name: t("product_previews.cycles.cycle_two_name"),
      badge: t("project_cycles.status.completed"),
      badgeStyle: p.pillSuccess,
      ratio: t("product_previews.cycles.work_items_ratio", { completed: 20, total: 23 }),
      date: t("product_previews.cycles.date_range_short"),
      percent: 87,
    },
    {
      name: t("product_previews.cycles.cycle_three_name"),
      badge: t("project_cycles.status.draft"),
      badgeStyle: p.pill,
      ratio: t("product_previews.cycles.work_items_ratio", { completed: 0, total: 12 }),
      date: t("product_previews.cycles.no_due_date"),
      percent: 0,
    },
  ];

  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex items-center justify-between gap-2 border-b px-3 py-2", p.divider)}>
        <div className="flex min-w-0 items-center gap-2.5 overflow-hidden text-body-xs-regular">
          {tabs.map((label, idx) => (
            <span
              key={label}
              className={cn(
                "shrink-0 pb-0.5",
                idx === 0 ? "border-b-2 border-[#2563EB] font-semibold text-[#2563EB]" : p.muted
              )}
            >
              {label}
            </span>
          ))}
        </div>
        <DemoBadge isDark={isDark} />
      </div>
      <div
        className={cn("grid gap-2.5 p-3", isEmptyState ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-2")}
      >
        {(isEmptyState ? cards : cards.slice(0, 2)).map((card) => (
          <div key={card.name} className={cn("rounded-md border p-2.5", p.card, p.border)}>
            <div className="flex items-start justify-between gap-1.5">
              <span className={cn("truncate text-body-xs-semibold", p.heading)}>{card.name}</span>
              <span
                className={cn(
                  "shrink-0 rounded border px-1.5 py-0.5 text-caption-sm-regular leading-none",
                  card.badgeStyle
                )}
              >
                {card.badge}
              </span>
            </div>
            <div className={cn("mt-2 text-caption-sm-regular", p.muted)}>{card.ratio}</div>
            <div className="mt-1.5">
              <ProgressTrack percent={card.percent} isDark={isDark} />
            </div>
            <div className={cn("mt-2 text-caption-sm-regular", p.muted)}>{card.date}</div>
          </div>
        ))}
      </div>
      {isEmptyState && (
        <div className={cn("mx-3 mb-3 rounded-lg border p-3", p.inset, p.border)}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={cn("rounded border px-1.5 py-0.5 text-caption-sm-regular leading-none", p.pillWarning)}
                >
                  {t("product_previews.cycles.days_left", { count: 5 })}
                </span>
                <span className={cn("truncate text-body-xs-semibold", p.heading)}>
                  {t("product_previews.cycles.cycle_one_name")}
                </span>
              </div>
              <p className={cn("mt-1 text-caption-sm-regular", p.muted)}>
                {t("product_previews.cycles.detail_summary")}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3 text-caption-sm-regular">
              <div>
                <span className={p.muted}>{t("common.order_by.start_date")}</span>
                <div className={cn("font-medium", p.heading)}>{t("product_previews.cycles.start_date_value")}</div>
              </div>
              <div>
                <span className={p.muted}>{t("common.order_by.due_date")}</span>
                <div className={cn("font-medium", p.heading)}>{t("product_previews.cycles.due_date_value")}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function ModulesPreviewScene({ variant, isDark }: TSceneProps) {
  const { t } = useTranslation();
  const p = getPreviewPalette(isDark);
  const isEmptyState = variant === "empty-state";

  const modules = [
    {
      name: t("product_previews.modules.module_one_name"),
      status: t("project_modules.status.in_progress"),
      statusStyle: p.pillWarning,
      ratio: t("product_previews.cycles.work_items_ratio", { completed: 16, total: 23 }),
      date: t("product_previews.modules.date_range_short"),
      percent: 42,
    },
    {
      name: t("product_previews.modules.module_two_name"),
      status: t("project_modules.status.planned"),
      statusStyle: p.pillAccent,
      ratio: t("product_previews.cycles.work_items_ratio", { completed: 18, total: 23 }),
      date: t("product_previews.modules.date_range_short"),
      percent: 78,
    },
    {
      name: t("product_previews.modules.module_three_name"),
      status: t("project_modules.status.in_progress"),
      statusStyle: p.pillWarning,
      ratio: t("product_previews.cycles.work_items_ratio", { completed: 7, total: 20 }),
      date: t("product_previews.cycles.date_range_short"),
      percent: 35,
    },
  ];

  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex items-center justify-between gap-2 border-b px-3 py-2", p.divider)}>
        <div className="flex min-w-0 items-center gap-1.5 text-body-xs-regular">
          <span className={cn("truncate", p.muted)}>{t("product_previews.project_name")}</span>
          <span className={p.muted}>/</span>
          <span className={cn("shrink-0 font-semibold", p.heading)}>{t("common.modules")}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="rounded bg-[#2563EB] px-2 py-0.5 text-caption-sm-medium text-white">
            {t("product_previews.modules.new_module")}
          </span>
          <DemoBadge isDark={isDark} />
        </div>
      </div>
      <div
        className={cn("grid gap-2.5 p-3", isEmptyState ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-2")}
      >
        {(isEmptyState ? modules : modules.slice(0, 2)).map((mod) => (
          <div key={mod.name} className={cn("rounded-md border p-2.5", p.card, p.border)}>
            <div className="flex items-start justify-between gap-1.5">
              <span className={cn("truncate text-body-xs-semibold", p.heading)}>{mod.name}</span>
              <span
                className={cn(
                  "shrink-0 rounded border px-1.5 py-0.5 text-caption-sm-regular leading-none",
                  mod.statusStyle
                )}
              >
                {mod.status}
              </span>
            </div>
            <div className={cn("mt-2 text-caption-sm-regular", p.muted)}>{mod.ratio}</div>
            <div className="mt-1.5">
              <ProgressTrack percent={mod.percent} isDark={isDark} />
            </div>
            <div className={cn("mt-2 text-caption-sm-regular", p.muted)}>{mod.date}</div>
          </div>
        ))}
      </div>
      {isEmptyState && (
        <div className={cn("mx-3 mb-3 rounded-lg border p-3", p.inset, p.border)}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={cn("rounded border px-1.5 py-0.5 text-caption-sm-regular leading-none", p.pillWarning)}
                >
                  {t("project_modules.status.in_progress")}
                </span>
                <span className={cn("truncate text-body-xs-semibold", p.heading)}>
                  {t("product_previews.modules.module_one_name")}
                </span>
              </div>
              <p className={cn("mt-1 text-caption-sm-regular", p.muted)}>
                {t("product_previews.modules.detail_summary")}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3 text-caption-sm-regular">
              <div>
                <span className={p.muted}>{t("common.order_by.start_date")}</span>
                <div className={cn("font-medium", p.heading)}>{t("product_previews.modules.start_date_value")}</div>
              </div>
              <div>
                <span className={p.muted}>{t("common.order_by.due_date")}</span>
                <div className={cn("font-medium", p.heading)}>{t("product_previews.modules.due_date_value")}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function ViewsPreviewScene({ variant, isDark }: TSceneProps) {
  const { t } = useTranslation();
  const p = getPreviewPalette(isDark);
  const isEmptyState = variant === "empty-state";

  const rows = [
    {
      title: t("product_previews.views.view_one_title"),
      desc: t("product_previews.views.view_one_desc"),
      count: 3,
    },
    {
      title: t("product_previews.views.view_two_title"),
      desc: t("product_previews.views.view_two_desc"),
      count: 3,
    },
    {
      title: t("product_previews.views.view_three_title"),
      desc: t("product_previews.views.view_three_desc"),
      count: 2,
    },
  ];

  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex items-center justify-between gap-2 border-b px-3 py-2", p.divider)}>
        <div className="flex min-w-0 items-center gap-1.5 text-body-xs-regular">
          <span className={cn("truncate", p.muted)}>{t("product_previews.project_name")}</span>
          <span className={p.muted}>/</span>
          <span className={cn("shrink-0 font-semibold", p.heading)}>{t("views")}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="rounded bg-[#2563EB] px-2 py-0.5 text-caption-sm-medium text-white">
            {t("product_previews.views.new_view")}
          </span>
          <DemoBadge isDark={isDark} />
        </div>
      </div>
      <div className={cn("divide-y px-3", p.divider)}>
        {(isEmptyState ? rows : rows.slice(0, 2)).map((row) => (
          <div key={row.title} className="flex items-center justify-between gap-2 py-2">
            <div className="min-w-0">
              <div className={cn("truncate text-body-xs-semibold", p.heading)}>{row.title}</div>
              <div className={cn("truncate text-caption-sm-regular", p.muted)}>{row.desc}</div>
            </div>
            <span className={cn("shrink-0 rounded border px-1.5 py-0.5 text-caption-sm-regular leading-none", p.pill)}>
              {t("product_previews.views.filters_count", { count: row.count })}
            </span>
          </div>
        ))}
      </div>
      <div className={cn("mx-3 mt-1 mb-3 rounded-lg border p-2.5", p.inset, p.border)}>
        <div className="flex flex-wrap items-center gap-1.5 text-caption-sm-regular">
          <span className={cn("rounded border px-1.5 py-0.5 font-medium", p.pill)}>{t("common.filters")}</span>
          <span className={cn("rounded border px-1.5 py-0.5", p.pill)}>
            {t("common.state")}：{t("project_modules.status.backlog")} · {t("project_modules.status.in_progress")}
          </span>
          <span className={cn("rounded border px-1.5 py-0.5", p.pill)}>
            {t("common.labels")}：{t("product_previews.views.label_bugs")} ·{" "}
            {t("product_previews.views.label_improvements")}
          </span>
          {isEmptyState && (
            <span className={cn("rounded border px-1.5 py-0.5", p.pill)}>
              {t("common.assignees")}：{t("product_previews.views.sample_member")}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function PagesPreviewScene({ variant, isDark }: TSceneProps) {
  const { t } = useTranslation();
  const p = getPreviewPalette(isDark);
  const isEmptyState = variant === "empty-state";

  const recentPages = [
    {
      title: t("product_previews.pages.recent_one"),
      time: t("product_previews.pages.recent_time_one"),
    },
    {
      title: t("product_previews.pages.recent_two"),
      time: t("product_previews.pages.recent_time_two"),
    },
    {
      title: t("product_previews.pages.recent_three"),
      time: t("product_previews.pages.recent_time_three"),
    },
  ];

  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex items-center justify-between gap-2 border-b px-3 py-2", p.divider)}>
        <div className="flex items-center gap-2 text-caption-sm-medium font-semibold">
          <span className={cn("rounded border px-1.5 py-0.5", p.pill)}>{t("common.pages")}</span>
          <span className={p.muted}>H1 · H2 · H3</span>
        </div>
        <DemoBadge isDark={isDark} />
      </div>
      <div className={cn("grid flex-1 gap-3 p-3", isEmptyState ? "grid-cols-1 sm:grid-cols-5" : "grid-cols-1")}>
        {isEmptyState && (
          <div className={cn("rounded-lg border p-2 sm:col-span-2", p.card, p.border)}>
            <div className={cn("divide-y", p.divider)}>
              {recentPages.map((entry) => (
                <div
                  key={entry.title}
                  className="flex items-center justify-between gap-2 py-1.5 text-caption-sm-regular"
                >
                  <span className={cn("truncate font-medium", p.heading)}>{entry.title}</span>
                  <span className={cn("shrink-0 text-caption-sm-regular", p.muted)}>{entry.time}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        <div className={cn("min-w-0", isEmptyState ? "sm:col-span-3" : "")}>
          <div className={cn("text-body-sm-semibold", p.heading)}>{t("product_previews.pages.heading")}</div>
          <p className={cn("mt-1 text-caption-sm-regular leading-relaxed", p.body)}>
            {t("product_previews.pages.lead")}
          </p>
          <div className={cn("mt-2 text-body-xs-semibold", p.heading)}>{t("product_previews.pages.subheading")}</div>
          <p className={cn("mt-0.5 text-caption-sm-regular leading-relaxed", p.muted)}>
            {t("product_previews.pages.body")}
          </p>
          <div className="mt-2 space-y-1 text-caption-sm-regular">
            <div className={cn("flex items-center gap-1.5", p.body)}>
              <span className={cn("h-2.5 w-2.5 shrink-0 rounded-xs border", p.border)} />
              <span className="truncate">{t("product_previews.pages.todo_one")}</span>
            </div>
            <div className={cn("flex items-center gap-1.5", p.body)}>
              <span className={cn("h-2.5 w-2.5 shrink-0 rounded-xs border", p.border)} />
              <span className="truncate">{t("product_previews.pages.todo_two")}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function IntakePreviewScene({ isDark }: TSceneProps) {
  const { t } = useTranslation();
  const p = getPreviewPalette(isDark);

  const actions = [
    { label: t("inbox_issue.actions.snooze"), style: p.pill },
    { label: t("inbox_issue.actions.mark_as_duplicate"), style: p.pill },
    { label: t("inbox_issue.actions.accept"), style: p.pillSuccess },
    { label: t("inbox_issue.actions.decline"), style: p.pillDanger },
    { label: t("inbox_issue.actions.delete"), style: p.pillDanger },
  ];

  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2", p.divider)}>
        <div className="flex flex-wrap items-center gap-1.5">
          {actions.map((action) => (
            <span
              key={action.label}
              className={cn("rounded border px-1.5 py-0.5 text-caption-sm-medium leading-none", action.style)}
            >
              {action.label}
            </span>
          ))}
        </div>
        <DemoBadge isDark={isDark} />
      </div>
      <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-5">
        <div className="flex min-w-0 flex-col justify-between gap-2.5 sm:col-span-3">
          <div>
            <div className={cn("text-body-sm-semibold", p.heading)}>{t("product_previews.intake.item_heading")}</div>
            <p className={cn("mt-1 text-caption-sm-regular leading-relaxed", p.muted)}>
              {t("product_previews.intake.item_summary")}
            </p>
          </div>
          <div className={cn("rounded-lg border p-2", p.card, p.border)}>
            <div className={cn("mb-1.5 text-caption-sm-medium font-semibold", p.heading)}>
              {t("product_previews.intake.title")}
            </div>
            <div className={cn("divide-y text-caption-sm-regular", p.divider)}>
              <div className="flex items-center justify-between gap-2 py-1">
                <span className={cn("truncate", p.body)}>{t("product_previews.intake.queue_one")}</span>
                <span
                  className={cn(
                    "shrink-0 rounded border px-1.5 py-0.5 text-caption-sm-regular leading-none",
                    p.pillDanger
                  )}
                >
                  {t("inbox_issue.status.declined.title")}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 py-1">
                <span className={cn("truncate", p.body)}>{t("product_previews.intake.queue_two")}</span>
                <span
                  className={cn(
                    "shrink-0 rounded border px-1.5 py-0.5 text-caption-sm-regular leading-none",
                    p.pillWarning
                  )}
                >
                  {t("inbox_issue.status.pending.title")}
                </span>
              </div>
            </div>
          </div>
        </div>
        <div className={cn("rounded-lg border p-2.5 sm:col-span-2", p.card, p.border)}>
          <div className={cn("text-body-xs-semibold", p.heading)}>{t("common.properties")}</div>
          <div className="mt-2 space-y-2 text-caption-sm-regular">
            <div className="flex items-center justify-between gap-2">
              <span className={p.muted}>{t("common.state")}</span>
              <span className={cn("rounded border px-1.5 py-0.5 text-caption-sm-regular leading-none", p.pill)}>
                {t("project_modules.status.backlog")}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className={p.muted}>{t("common.assignees")}</span>
              <span className={cn("font-medium", p.heading)}>{t("product_previews.views.sample_member")}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className={p.muted}>{t("common.priority")}</span>
              <span className={cn("rounded border px-1.5 py-0.5 text-caption-sm-regular leading-none", p.pillDanger)}>
                {t("issue.priority.high")}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className={p.muted}>{t("common.order_by.due_date")}</span>
              <span className={cn("font-medium", p.heading)}>{t("product_previews.intake.due_date_value")}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
