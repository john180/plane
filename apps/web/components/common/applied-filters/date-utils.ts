/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { capitalizeFirstLetter, renderFormattedDate } from "@plane/utils";

export type TDateFilterOptionLike = {
  value: string;
  i18n_name: string;
};

export type TDateFilterTranslator = (key: string, params?: Record<string, string | number>) => string;

export const getAppliedDateFilterLabel = (
  value: string,
  t: TDateFilterTranslator,
  options: readonly TDateFilterOptionLike[]
): string => {
  const dateDetails = options.find((d) => d.value === value);

  if (dateDetails) return t(dateDetails.i18n_name);

  const dateParts = value.split(";");
  if (dateParts.length === 2) {
    const [date, time] = dateParts;
    const formattedDate = renderFormattedDate(date) ?? "";

    if (time === "after") return t("reporting.filters.after_date", { date: formattedDate });
    if (time === "before") return t("reporting.filters.before_date", { date: formattedDate });
    return `${capitalizeFirstLetter(time)} ${formattedDate}`;
  }

  return "";
};
