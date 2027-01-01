/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
// plane utils
import { useTranslation } from "@plane/i18n";
import { cn } from "@plane/utils";
// hooks
import { useTimeLineChartStore } from "@/hooks/use-timeline-chart";
//
import { HEADER_HEIGHT, SIDEBAR_WIDTH } from "../../constants";
import type { IWeekBlock } from "../../views";

const WEEKDAY_NARROW_KEYS: Record<string, string> = {
  sun: "reporting.gantt.weekdays_narrow.sun",
  mon: "reporting.gantt.weekdays_narrow.mon",
  tue: "reporting.gantt.weekdays_narrow.tue",
  wed: "reporting.gantt.weekdays_narrow.wed",
  thurs: "reporting.gantt.weekdays_narrow.thurs",
  fri: "reporting.gantt.weekdays_narrow.fri",
  sat: "reporting.gantt.weekdays_narrow.sat",
};

const SHORT_MONTH_YEAR_FORMATTERS = {
  "zh-CN": new Intl.DateTimeFormat("zh-CN", { month: "short", year: "numeric", timeZone: "UTC" }),
  "en-US": new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" }),
} as const;

export const WeekChartView = observer(function WeekChartView(_props: any) {
  const { t, currentLocale } = useTranslation();
  const { currentViewData, renderView } = useTimeLineChartStore();
  const weekBlocks: IWeekBlock[] = renderView;
  const shortMonthYearFormatter = SHORT_MONTH_YEAR_FORMATTERS[currentLocale === "zh-CN" ? "zh-CN" : "en-US"];

  const formatWeekRangeTitle = (block: IWeekBlock) => {
    const startLabel = shortMonthYearFormatter.format(new Date(Date.UTC(block.startYear, block.startMonth, 1)));
    if (block.startMonth === block.endMonth && block.startYear === block.endYear) {
      return startLabel;
    }
    const endLabel = shortMonthYearFormatter.format(new Date(Date.UTC(block.endYear, block.endMonth, 1)));
    return `${startLabel} - ${endLabel}`;
  };

  return (
    <div className={`absolute top-0 left-0 flex h-max min-h-full w-max`}>
      {currentViewData &&
        weekBlocks?.map((block) => (
          <div
            key={`month-${block?.startDate.toString()}-${block?.endDate.toString()}`}
            className="relative flex flex-col"
          >
            {/** Header Div */}
            <div
              className="sticky top-0 z-[5] w-full flex-shrink-0 bg-surface-1 after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:border-b after:border-subtle-1"
              style={{
                height: `${HEADER_HEIGHT}px`,
              }}
            >
              {/** Main Months Title */}
              <div className="inline-flex h-7 w-full justify-between border-r-[0.5px] border-b-[0.5px] border-subtle-1">
                <div
                  className="sticky z-[1] m-1 flex items-center bg-surface-1 px-3 py-1 text-body-xs-regular whitespace-nowrap text-secondary capitalize"
                  style={{
                    left: `${SIDEBAR_WIDTH}px`,
                  }}
                >
                  {formatWeekRangeTitle(block)}
                </div>
                <div className="sticky px-3 py-2 text-caption-sm-regular whitespace-nowrap text-placeholder capitalize">
                  {t("reporting.gantt.week_number", { week: block.weekNumber })}
                </div>
              </div>
              {/** Days Sub title */}
              <div className="flex h-5 w-full">
                {block?.children?.map((weekDay) => (
                  <div
                    key={`sub-title-${block.weekNumber}-${weekDay.date.toISOString()}`}
                    className={cn(
                      "flex flex-shrink-0 justify-between border-r-[0.5px] border-subtle-1 p-1 text-center capitalize",
                      {
                        "bg-accent-primary/20": weekDay.today,
                      }
                    )}
                    style={{ width: `${currentViewData?.data.dayWidth}px` }}
                  >
                    <div className="space-x-1 text-caption-sm-medium text-placeholder">
                      {WEEKDAY_NARROW_KEYS[weekDay.dayData.shortTitle]
                        ? t(WEEKDAY_NARROW_KEYS[weekDay.dayData.shortTitle])
                        : weekDay.dayData.abbreviation}
                    </div>
                    <div className="space-x-1 text-caption-sm-medium">
                      <span
                        className={cn({
                          "rounded-sm bg-accent-primary px-1 text-on-color": weekDay.today,
                        })}
                      >
                        {weekDay.date.getDate()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {/** Day Columns */}
            <div className="flex h-full w-full flex-grow bg-surface-1">
              {block?.children?.map((weekDay) => (
                <div
                  key={`column-${block.weekNumber}-${weekDay.date.toISOString()}`}
                  className={cn("h-full overflow-hidden border-r-[0.5px] border-subtle-1", {
                    "bg-accent-primary/20": weekDay.today,
                  })}
                  style={{ width: `${currentViewData?.data.dayWidth}px` }}
                >
                  {["sat", "sun"].includes(weekDay?.dayData?.shortTitle) && <div className="h-full bg-surface-2" />}
                </div>
              ))}
            </div>
          </div>
        ))}
    </div>
  );
});
