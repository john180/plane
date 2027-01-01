/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { getTimezoneSearchAliases } from "@plane/i18n";
import type { TTimezoneObject } from "@plane/types";

export type TTimezoneTranslateFn = (key: string, params?: Record<string, unknown>) => string;

export type TGroupedTimezone = {
  value: string;
  utc_offset: string;
  gmt_offset: string;
  rawLabel: string;
  rawLabels: string[];
};

export type TLocalizedTimezoneOption = {
  value: string;
  label: string;
  utcOffset: string;
  gmtOffset: string;
  displayLabel: string;
  query: string;
  keywords: string[];
};

const LOCATION_KEY_PREFIX = "timezone_selector.locations.";
const UTC_LOCATION_KEY = `${LOCATION_KEY_PREFIX}utc`;

const extractLocationKey = (i18nKey: string): string =>
  i18nKey.startsWith(LOCATION_KEY_PREFIX) ? i18nKey.slice(LOCATION_KEY_PREFIX.length) : i18nKey;

const IANA_TIMEZONE_LOCATION_ENTRIES: ReadonlyArray<readonly [string, string]> = [
  ["Africa/Algiers", "timezone_selector.locations.africa_algiers"],
  ["Africa/Casablanca", "timezone_selector.locations.africa_casablanca"],
  ["Africa/Harare", "timezone_selector.locations.africa_harare"],
  ["Africa/Johannesburg", "timezone_selector.locations.africa_johannesburg"],
  ["Africa/Lagos", "timezone_selector.locations.africa_lagos"],
  ["Africa/Monrovia", "timezone_selector.locations.africa_monrovia"],
  ["Africa/Nairobi", "timezone_selector.locations.africa_nairobi"],
  ["Africa/Tunis", "timezone_selector.locations.africa_tunis"],
  ["America/Adak", "timezone_selector.locations.america_adak"],
  ["America/Anchorage", "timezone_selector.locations.america_anchorage"],
  ["America/Argentina/Buenos_Aires", "timezone_selector.locations.america_argentina_buenos_aires"],
  ["America/Belize", "timezone_selector.locations.america_belize"],
  ["America/Bogota", "timezone_selector.locations.america_bogota"],
  ["America/Cancun", "timezone_selector.locations.america_cancun"],
  ["America/Caracas", "timezone_selector.locations.america_caracas"],
  ["America/Chicago", "timezone_selector.locations.america_chicago"],
  ["America/Chihuahua", "timezone_selector.locations.america_chihuahua"],
  ["America/Costa_Rica", "timezone_selector.locations.america_costa_rica"],
  ["America/Denver", "timezone_selector.locations.america_denver"],
  ["America/El_Salvador", "timezone_selector.locations.america_el_salvador"],
  ["America/Godthab", "timezone_selector.locations.america_godthab"],
  ["America/Guatemala", "timezone_selector.locations.america_guatemala"],
  ["America/Guayaquil", "timezone_selector.locations.america_guayaquil"],
  ["America/Guyana", "timezone_selector.locations.america_guyana"],
  ["America/Halifax", "timezone_selector.locations.america_halifax"],
  ["America/La_Paz", "timezone_selector.locations.america_la_paz"],
  ["America/Lima", "timezone_selector.locations.america_lima"],
  ["America/Los_Angeles", "timezone_selector.locations.america_los_angeles"],
  ["America/Managua", "timezone_selector.locations.america_managua"],
  ["America/Manaus", "timezone_selector.locations.america_manaus"],
  ["America/Mexico_City", "timezone_selector.locations.america_mexico_city"],
  ["America/Montevideo", "timezone_selector.locations.america_montevideo"],
  ["America/New_York", "timezone_selector.locations.america_new_york"],
  ["America/Panama", "timezone_selector.locations.america_panama"],
  ["America/Phoenix", "timezone_selector.locations.america_phoenix"],
  ["America/Regina", "timezone_selector.locations.america_regina"],
  ["America/Santiago", "timezone_selector.locations.america_santiago"],
  ["America/Sao_Paulo", "timezone_selector.locations.america_sao_paulo"],
  ["America/St_Johns", "timezone_selector.locations.america_st_johns"],
  ["America/Tegucigalpa", "timezone_selector.locations.america_tegucigalpa"],
  ["America/Tijuana", "timezone_selector.locations.america_tijuana"],
  ["Asia/Almaty", "timezone_selector.locations.asia_almaty"],
  ["Asia/Anadyr", "timezone_selector.locations.asia_anadyr"],
  ["Asia/Baghdad", "timezone_selector.locations.asia_baghdad"],
  ["Asia/Baku", "timezone_selector.locations.asia_baku"],
  ["Asia/Bangkok", "timezone_selector.locations.asia_bangkok"],
  ["Asia/Bishkek", "timezone_selector.locations.asia_bishkek"],
  ["Asia/Colombo", "timezone_selector.locations.asia_colombo"],
  ["Asia/Dhaka", "timezone_selector.locations.asia_dhaka"],
  ["Asia/Dubai", "timezone_selector.locations.asia_dubai"],
  ["Asia/Ho_Chi_Minh", "timezone_selector.locations.asia_ho_chi_minh"],
  ["Asia/Hong_Kong", "timezone_selector.locations.asia_hong_kong"],
  ["Asia/Jakarta", "timezone_selector.locations.asia_jakarta"],
  ["Asia/Jerusalem", "timezone_selector.locations.asia_jerusalem"],
  ["Asia/Kabul", "timezone_selector.locations.asia_kabul"],
  ["Asia/Karachi", "timezone_selector.locations.asia_karachi"],
  ["Asia/Kathmandu", "timezone_selector.locations.asia_kathmandu"],
  ["Asia/Kolkata", "timezone_selector.locations.asia_kolkata"],
  ["Asia/Krasnoyarsk", "timezone_selector.locations.asia_krasnoyarsk"],
  ["Asia/Magadan", "timezone_selector.locations.asia_magadan"],
  ["Asia/Novosibirsk", "timezone_selector.locations.asia_novosibirsk"],
  ["Asia/Riyadh", "timezone_selector.locations.asia_riyadh"],
  ["Asia/Seoul", "timezone_selector.locations.asia_seoul"],
  ["Asia/Shanghai", "timezone_selector.locations.asia_shanghai"],
  ["Asia/Singapore", "timezone_selector.locations.asia_singapore"],
  ["Asia/Srednekolymsk", "timezone_selector.locations.asia_srednekolymsk"],
  ["Asia/Tashkent", "timezone_selector.locations.asia_tashkent"],
  ["Asia/Tbilisi", "timezone_selector.locations.asia_tbilisi"],
  ["Asia/Tehran", "timezone_selector.locations.asia_tehran"],
  ["Asia/Thimphu", "timezone_selector.locations.asia_thimphu"],
  ["Asia/Tokyo", "timezone_selector.locations.asia_tokyo"],
  ["Asia/Ulaanbaatar", "timezone_selector.locations.asia_ulaanbaatar"],
  ["Asia/Vladivostok", "timezone_selector.locations.asia_vladivostok"],
  ["Asia/Yakutsk", "timezone_selector.locations.asia_yakutsk"],
  ["Asia/Yangon", "timezone_selector.locations.asia_yangon"],
  ["Asia/Yekaterinburg", "timezone_selector.locations.asia_yekaterinburg"],
  ["Asia/Yerevan", "timezone_selector.locations.asia_yerevan"],
  ["Atlantic/Azores", "timezone_selector.locations.atlantic_azores"],
  ["Atlantic/Bermuda", "timezone_selector.locations.atlantic_bermuda"],
  ["Atlantic/Cape_Verde", "timezone_selector.locations.atlantic_cape_verde"],
  ["Atlantic/Reykjavik", "timezone_selector.locations.atlantic_reykjavik"],
  ["Atlantic/South_Georgia", "timezone_selector.locations.atlantic_south_georgia"],
  ["Atlantic/Stanley", "timezone_selector.locations.atlantic_stanley"],
  ["Australia/Adelaide", "timezone_selector.locations.australia_adelaide"],
  ["Australia/Brisbane", "timezone_selector.locations.australia_brisbane"],
  ["Australia/Darwin", "timezone_selector.locations.australia_darwin"],
  ["Australia/Eucla", "timezone_selector.locations.australia_eucla"],
  ["Australia/Lord_Howe", "timezone_selector.locations.australia_lord_howe"],
  ["Australia/Perth", "timezone_selector.locations.australia_perth"],
  ["Australia/Sydney", "timezone_selector.locations.australia_sydney"],
  ["Europe/Astrakhan", "timezone_selector.locations.europe_astrakhan"],
  ["Europe/Athens", "timezone_selector.locations.europe_athens"],
  ["Europe/Dublin", "timezone_selector.locations.europe_dublin"],
  ["Europe/Kyiv", "timezone_selector.locations.europe_kyiv"],
  ["Europe/Lisbon", "timezone_selector.locations.europe_lisbon"],
  ["Europe/Moscow", "timezone_selector.locations.europe_moscow"],
  ["Europe/Paris", "timezone_selector.locations.europe_paris"],
  ["Indian/Chagos", "timezone_selector.locations.indian_chagos"],
  ["Indian/Cocos", "timezone_selector.locations.indian_cocos"],
  ["Indian/Maldives", "timezone_selector.locations.indian_maldives"],
  ["Indian/Mauritius", "timezone_selector.locations.indian_mauritius"],
  ["Pacific/Apia", "timezone_selector.locations.pacific_apia"],
  ["Pacific/Auckland", "timezone_selector.locations.pacific_auckland"],
  ["Pacific/Bougainville", "timezone_selector.locations.pacific_bougainville"],
  ["Pacific/Chatham", "timezone_selector.locations.pacific_chatham"],
  ["Pacific/Fiji", "timezone_selector.locations.pacific_fiji"],
  ["Pacific/Gambier", "timezone_selector.locations.pacific_gambier"],
  ["Pacific/Guadalcanal", "timezone_selector.locations.pacific_guadalcanal"],
  ["Pacific/Guam", "timezone_selector.locations.pacific_guam"],
  ["Pacific/Honolulu", "timezone_selector.locations.pacific_honolulu"],
  ["Pacific/Kiritimati", "timezone_selector.locations.pacific_kiritimati"],
  ["Pacific/Marquesas", "timezone_selector.locations.pacific_marquesas"],
  ["Pacific/Midway", "timezone_selector.locations.pacific_midway"],
  ["Pacific/Norfolk", "timezone_selector.locations.pacific_norfolk"],
  ["Pacific/Pago_Pago", "timezone_selector.locations.pacific_pago_pago"],
  ["Pacific/Palau", "timezone_selector.locations.pacific_palau"],
  ["Pacific/Tahiti", "timezone_selector.locations.pacific_tahiti"],
  ["Pacific/Tongatapu", "timezone_selector.locations.pacific_tongatapu"],
  ["UTC", UTC_LOCATION_KEY],
];

export const TIMEZONE_LOCATION_KEY_BY_IANA: ReadonlyMap<string, string> = new Map(IANA_TIMEZONE_LOCATION_ENTRIES);

const dedupeNonEmptyTokens = (tokens: Array<string | undefined>): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const token of tokens) {
    const trimmed = token?.trim();
    if (!trimmed) continue;
    const normalized = trimmed.toLowerCase();
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(trimmed);
  }

  return result;
};

const safeTranslate = (t: TTimezoneTranslateFn, key: string, params?: Record<string, unknown>): string | undefined => {
  const translated = params === undefined ? t(key) : t(key, params);
  if (!translated || translated === key) return undefined;
  return translated;
};

/**
 * Group backend timezone records by stable IANA `value` while preserving original order
 * and raw `utc_offset` / `gmt_offset` values.
 */
export const groupTimezones = (timezones: TTimezoneObject[]): TGroupedTimezone[] => {
  const groupedMap = new Map<string, TGroupedTimezone>();

  for (const timezone of timezones) {
    const key = timezone.value;
    const existing = groupedMap.get(key);

    if (!existing) {
      groupedMap.set(key, {
        value: timezone.value,
        utc_offset: timezone.utc_offset,
        gmt_offset: timezone.gmt_offset,
        rawLabel: timezone.label,
        rawLabels: timezone.label ? [timezone.label] : [],
      });
    } else {
      existing.rawLabel = existing.rawLabel ? `${existing.rawLabel}, ${timezone.label}` : timezone.label;
      if (timezone.label) {
        existing.rawLabels.push(timezone.label);
      }
    }
  }

  return Array.from(groupedMap.values());
};

/**
 * Resolve a localized display label for a timezone strictly by its stable IANA `value`.
 * Unknown timezone identifiers safely fall back to the API-provided label (or identifier).
 */
export const getLocalizedTimezoneLabel = (
  ianaValue: string,
  fallbackLabel: string,
  t: TTimezoneTranslateFn
): string => {
  const i18nKey = TIMEZONE_LOCATION_KEY_BY_IANA.get(ianaValue);
  if (!i18nKey) {
    return fallbackLabel || ianaValue;
  }

  return safeTranslate(t, i18nKey) ?? (fallbackLabel || ianaValue);
};

/**
 * Build structured, localized, multi-alias searchable timezone options for selectors and Power K.
 */
export const buildTimezoneOptions = (
  timezones: TTimezoneObject[] | undefined,
  t: TTimezoneTranslateFn
): TLocalizedTimezoneOption[] => {
  const grouped = groupTimezones(timezones || []);

  const localizedOptions: TLocalizedTimezoneOption[] = grouped.map((timezone) => {
    const i18nKey = TIMEZONE_LOCATION_KEY_BY_IANA.get(timezone.value);
    const label = getLocalizedTimezoneLabel(timezone.value, timezone.rawLabel, t);
    const displayLabel = timezone.utc_offset ? `${timezone.utc_offset} ${label}` : label;
    const bilingualAliases = i18nKey ? getTimezoneSearchAliases(extractLocationKey(i18nKey)) : [];

    const keywords = dedupeNonEmptyTokens([
      displayLabel,
      label,
      timezone.value,
      timezone.rawLabel,
      ...timezone.rawLabels,
      ...bilingualAliases,
      timezone.gmt_offset,
      timezone.utc_offset,
    ]);

    return {
      value: timezone.value,
      label,
      utcOffset: timezone.utc_offset,
      gmtOffset: timezone.gmt_offset,
      displayLabel,
      query: keywords.join(" "),
      keywords,
    };
  });

  const utcLabel = safeTranslate(t, UTC_LOCATION_KEY) ?? "UTC";
  const utcAliases = getTimezoneSearchAliases("utc");
  const utcKeywords = dedupeNonEmptyTokens([utcLabel, "UTC", ...utcAliases]);

  localizedOptions.push({
    value: "UTC",
    label: utcLabel,
    utcOffset: "",
    gmtOffset: "",
    displayLabel: utcLabel,
    query: utcKeywords.join(" "),
    keywords: utcKeywords,
  });

  return localizedOptions;
};
