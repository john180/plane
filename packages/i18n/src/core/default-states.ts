/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

export type TDefaultStateKey = "backlog" | "todo" | "in_progress" | "done" | "cancelled" | "triage";

export const DEFAULT_STATE_TRANSLATION_KEYS = {
  backlog: "default_states.backlog",
  todo: "default_states.todo",
  in_progress: "default_states.in_progress",
  done: "default_states.done",
  cancelled: "default_states.cancelled",
  triage: "default_states.triage",
} as const satisfies Record<TDefaultStateKey, string>;

export type TLocalizableState = {
  name: string;
  default_state_key?: TDefaultStateKey | string | null | undefined;
};

type TStateTranslateFn = (key: string) => string;

/**
 * Resolves a state's display name using ONLY the server-provided `default_state_key`.
 * Never falls back to matching by raw English `name`, `group`, or `default` flag so user-created,
 * renamed, imported, or legacy states always keep their exact stored name.
 */
export function getLocalizedStateName(t: TStateTranslateFn, state: TLocalizableState | null | undefined): string {
  if (!state) return "";
  const key = state.default_state_key;
  if (typeof key === "string" && Object.prototype.hasOwnProperty.call(DEFAULT_STATE_TRANSLATION_KEYS, key)) {
    return t(DEFAULT_STATE_TRANSLATION_KEYS[key as TDefaultStateKey]);
  }
  return state.name;
}

/**
 * Returns searchable text combining the localized display name and the original stored `state.name`
 * when they differ, so bilingual queries match system default states without leaking aliases onto
 * custom states.
 */
export function getStateSearchText(t: TStateTranslateFn, state: TLocalizableState | null | undefined): string {
  if (!state) return "";
  const localizedName = getLocalizedStateName(t, state);
  return localizedName !== state.name ? `${localizedName} ${state.name}` : state.name;
}

/**
 * Matches a search query against both the original stored `state.name` and the localized display
 * name (when `default_state_key` resolves to a localized label).
 */
export function matchesStateSearchQuery(
  t: TStateTranslateFn,
  state: TLocalizableState,
  rawQuery: string | null | undefined
): boolean {
  const query = rawQuery?.trim().toLowerCase();
  if (!query) return true;
  if (state.name.toLowerCase().includes(query)) return true;
  const localizedName = getLocalizedStateName(t, state);
  return localizedName !== state.name && localizedName.toLowerCase().includes(query);
}
