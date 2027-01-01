/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { getWeekOfMonth, isValid } from "date-fns";
import { CHART_X_AXIS_DATE_PROPERTIES, ChartXAxisDateGrouping, TO_CAPITALIZE_PROPERTIES } from "@plane/constants";
import type { TChart, TChartDatum } from "@plane/types";
import { ChartXAxisProperty } from "@plane/types";
import {
  capitalizeFirstLetter,
  hexToHsl,
  hslToHex,
  renderFormattedDate,
  renderFormattedDateWithoutYear,
  renderFormattedMonthYear,
} from "@plane/utils";
//

export type TChartTranslator = (key: string, params?: Record<string, string | number>) => string;

const PRIORITY_LABEL_KEYS = new Map<string, string>([
  ["urgent", "urgent"],
  ["high", "high"],
  ["medium", "medium"],
  ["low", "low"],
  ["none", "none"],
]);

const STATE_GROUP_LABEL_KEYS = new Map<string, string>([
  ["backlog", "workspace_projects.state.backlog"],
  ["unstarted", "workspace_projects.state.unstarted"],
  ["started", "workspace_projects.state.started"],
  ["completed", "workspace_projects.state.completed"],
  ["cancelled", "workspace_projects.state.cancelled"],
  ["canceled", "workspace_projects.state.cancelled"],
  ["none", "none"],
]);

const isNullSentinelKey = (key: unknown): boolean => typeof key === "string" && key.toLowerCase() === "none";

const getLocalizedNullBucketLabel = (property: ChartXAxisProperty, t?: TChartTranslator): string => {
  if (!t) {
    return property === ChartXAxisProperty.ASSIGNEES ? "Unassigned" : "None";
  }
  return property === ChartXAxisProperty.ASSIGNEES ? t("unassigned") : t("none");
};

const getLocalizedCategoryLabel = (value: string, property: ChartXAxisProperty, t?: TChartTranslator): string => {
  if (!t || typeof value !== "string") return capitalizeFirstLetter(value);

  const normalized = value.toLowerCase();
  if (property === ChartXAxisProperty.PRIORITY) {
    const key = PRIORITY_LABEL_KEYS.get(normalized);
    if (key) return t(key);
  }
  if (property === ChartXAxisProperty.STATE_GROUPS) {
    const key = STATE_GROUP_LABEL_KEYS.get(normalized);
    if (key) return t(key);
  }

  return capitalizeFirstLetter(value);
};

const getDateGroupingName = (
  date: string,
  dateGrouping: ChartXAxisDateGrouping,
  t?: TChartTranslator,
  locale?: string
): string => {
  if (!date || ["none", "null"].includes(date.toLowerCase())) return t ? t("none") : "None";

  const formattedData = new Date(date);
  const isValidDate = isValid(formattedData);

  if (!isValidDate) return date;

  const year = formattedData.getFullYear();
  const currentYear = new Date().getFullYear();

  const isCurrentYear = year === currentYear;

  let parsedName: string | undefined;

  switch (dateGrouping) {
    case ChartXAxisDateGrouping.DAY:
      if (isCurrentYear) parsedName = renderFormattedDateWithoutYear(formattedData, locale);
      else parsedName = renderFormattedDate(formattedData, undefined, locale);
      break;
    case ChartXAxisDateGrouping.WEEK: {
      const month = renderFormattedDate(formattedData, "MMM", locale) ?? "";
      const week = getWeekOfMonth(formattedData);
      parsedName = t ? t("reporting.analytics.month_week", { month, week }) : `${month}, Week ${week}`;
      break;
    }
    case ChartXAxisDateGrouping.MONTH:
      if (isCurrentYear) parsedName = renderFormattedDate(formattedData, "MMM", locale);
      else parsedName = renderFormattedMonthYear(formattedData, locale);
      break;
    case ChartXAxisDateGrouping.YEAR:
      parsedName = `${year}`;
      break;
    default:
      parsedName = date;
  }

  return parsedName ?? date;
};

export const parseChartData = (
  data: TChart | null | undefined,
  xAxisProperty: ChartXAxisProperty | null | undefined,
  groupByProperty: ChartXAxisProperty | null | undefined,
  xAxisDateGrouping: ChartXAxisDateGrouping | null | undefined,
  t?: TChartTranslator,
  locale?: string
): TChart => {
  if (!data) {
    return {
      data: [],
      schema: {},
    };
  }
  const widgetData = structuredClone(data.data);
  const schema = structuredClone(data.schema);
  const allKeys = Object.keys(schema);
  const updatedWidgetData: TChartDatum[] = widgetData.map((datum) => {
    const keys = Object.keys(datum);
    const missingKeys = allKeys.filter((key) => !keys.includes(key));
    const missingValues: Record<string, number> = Object.fromEntries(missingKeys.map((key) => [key, 0]));

    if (xAxisProperty) {
      // localize known priority / state group labels (falling back to capitalizeFirstLetter)
      if (TO_CAPITALIZE_PROPERTIES.includes(xAxisProperty)) {
        datum.name = getLocalizedCategoryLabel(datum.name, xAxisProperty, t);
      } else if (CHART_X_AXIS_DATE_PROPERTIES.includes(xAxisProperty)) {
        // parse timestamp to visual date if xAxisProperty is in WIDGET_X_AXIS_DATE_PROPERTIES
        datum.name = getDateGroupingName(datum.name, xAxisDateGrouping ?? ChartXAxisDateGrouping.DAY, t, locale);
      } else if (isNullSentinelKey(datum.key)) {
        // Backend build_chart.py emits key="None"/"none" for NULL SQL buckets (e.g., unassigned work items or missing labels/cycles).
        // Real entities use UUID or numeric keys, so checking datum.key never overwrites user-defined names.
        datum.name = getLocalizedNullBucketLabel(xAxisProperty, t);
      }
    }

    return Object.assign(datum, missingValues);
  });

  // localize known priority / state group labels in groupBy schema
  const updatedSchema = schema;
  if (groupByProperty) {
    if (TO_CAPITALIZE_PROPERTIES.includes(groupByProperty)) {
      Object.keys(updatedSchema).forEach((key) => {
        updatedSchema[key] = getLocalizedCategoryLabel(updatedSchema[key], groupByProperty, t);
      });
    } else if (CHART_X_AXIS_DATE_PROPERTIES.includes(groupByProperty)) {
      Object.keys(updatedSchema).forEach((key) => {
        updatedSchema[key] = getDateGroupingName(
          updatedSchema[key],
          xAxisDateGrouping ?? ChartXAxisDateGrouping.DAY,
          t,
          locale
        );
      });
    } else {
      Object.keys(updatedSchema).forEach((key) => {
        if (isNullSentinelKey(key)) {
          updatedSchema[key] = getLocalizedNullBucketLabel(groupByProperty, t);
        }
      });
    }
  }

  return {
    data: updatedWidgetData,
    schema: updatedSchema,
  };
};

export const generateExtendedColors = (baseColorSet: string[], targetCount: number) => {
  const colors = [...baseColorSet];
  const baseCount = baseColorSet.length;

  if (targetCount <= baseCount) {
    return colors.slice(0, targetCount);
  }

  // Convert base colors to HSL
  const baseHSL = baseColorSet.map(hexToHsl);

  // Calculate average saturation and lightness from base colors
  const avgSat = baseHSL.reduce((sum, hsl) => sum + hsl.s, 0) / baseHSL.length;
  const avgLight = baseHSL.reduce((sum, hsl) => sum + hsl.l, 0) / baseHSL.length;

  // Sort base colors by hue for better distribution
  // oxlint-disable-next-line unicorn/no-array-sort
  const sortedBaseHSL = [...baseHSL].sort((a, b) => a.h - b.h);

  // Generate additional colors for each base color
  const colorsNeeded = targetCount - baseCount;
  const colorsPerBase = Math.ceil(colorsNeeded / baseCount);

  for (let i = 0; i < baseCount; i++) {
    const baseColor = sortedBaseHSL[i];
    const nextBaseColor = sortedBaseHSL[(i + 1) % baseCount];

    // Calculate hue distance to next base color
    const hueDistance = (nextBaseColor.h - baseColor.h + 360) % 360;
    const hueParts = colorsPerBase + 1;

    // Narrower ranges for more consistency
    const satRange = [Math.max(40, avgSat - 5), Math.min(60, avgSat + 5)];
    const lightRange = [Math.max(40, avgLight - 5), Math.min(60, avgLight + 5)];

    for (let j = 1; j <= colorsPerBase; j++) {
      if (colors.length >= targetCount) break;

      // Create evenly spaced hue variations between base colors
      const hueStep = (hueDistance / hueParts) * j;
      const newHue = (baseColor.h + hueStep) % 360;

      // Keep saturation and lightness closer to base color
      const newSat = baseColor.s * 0.8 + avgSat * 0.2;
      const newLight = baseColor.l * 0.8 + avgLight * 0.2;

      // Ensure values stay within desired ranges
      const finalSat = Math.max(satRange[0], Math.min(satRange[1], newSat));
      const finalLight = Math.max(lightRange[0], Math.min(lightRange[1], newLight));

      colors.push(
        hslToHex({
          h: newHue,
          s: finalSat,
          l: finalLight,
        })
      );
    }
  }

  return colors.slice(0, targetCount);
};
