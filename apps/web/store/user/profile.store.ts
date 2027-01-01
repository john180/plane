/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { cloneDeep, set } from "lodash-es";
import { action, makeObservable, observable, runInAction } from "mobx";
// plane imports
import {
  createLocalizedErrorState,
  FALLBACK_LANGUAGE,
  i18nInstance,
  isSupportedLanguage,
  setLanguage,
} from "@plane/i18n";
// types
import type { IUserTheme, TUserProfile } from "@plane/types";
import { EStartOfTheWeek } from "@plane/types";
// services
import { UserService } from "@/services/user.service";
// store
import type { CoreRootStore } from "../root.store";

type TError = {
  status: string;
  message: string;
};

export interface IUserProfileStore {
  // observables
  isLoading: boolean;
  error: TError | undefined;
  data: TUserProfile;
  // actions
  fetchUserProfile: () => Promise<TUserProfile | undefined>;
  updateUserProfile: (data: Partial<TUserProfile>) => Promise<TUserProfile | undefined>;
  finishUserOnboarding: () => Promise<void>;
  updateTourCompleted: () => Promise<TUserProfile | undefined>;
  updateUserTheme: (data: Partial<IUserTheme>) => Promise<TUserProfile | undefined>;
}

export class ProfileStore implements IUserProfileStore {
  isLoading: boolean = false;
  error: TError | undefined = undefined;
  data: TUserProfile = {
    id: undefined,
    user: undefined,
    role: undefined,
    last_workspace_id: undefined,
    theme: {
      theme: undefined,
      primary: undefined,
      background: undefined,
      darkPalette: false,
    },
    onboarding_step: {
      workspace_join: false,
      profile_complete: false,
      workspace_create: false,
      workspace_invite: false,
    },
    is_onboarded: false,
    is_tour_completed: false,
    use_case: undefined,
    billing_address_country: undefined,
    billing_address: undefined,
    has_billing_address: false,
    has_marketing_email_consent: false,
    created_at: "",
    updated_at: "",
    language: "",
    start_of_the_week: EStartOfTheWeek.SUNDAY,
    comment_submit_shortcut: "enter",
  };

  // fields being saved: the value to go back to, and the latest update with its request because updates can overlap
  private unsavedFields: {
    [K in keyof TUserProfile]?: { savedValue: unknown; update: Partial<TUserProfile>; request: Promise<TUserProfile> };
  } = {};

  // services
  userService: UserService;

  constructor(public store: CoreRootStore) {
    makeObservable(this, {
      // observables
      isLoading: observable.ref,
      error: observable,
      data: observable,
      // actions
      fetchUserProfile: action,
      updateUserProfile: action,
      updateTourCompleted: action,
      updateUserTheme: action,
    });
    // services
    this.userService = new UserService();
  }

  // helper action
  mutateUserProfile = (data: Partial<TUserProfile>) => {
    if (!data) return;
    Object.entries(data).forEach(([key, value]) => {
      if (key in this.data) set(this.data, key, value);
    });
  };

  // actions
  /**
   * @description fetches user profile information
   * @returns {Promise<TUserProfile | undefined>}
   */
  fetchUserProfile = async (): Promise<TUserProfile | undefined> => {
    try {
      runInAction(() => {
        this.isLoading = true;
        this.error = undefined;
      });
      const userProfile = await this.userService.getCurrentUserProfile();
      const hasServerLanguage = Boolean(userProfile.language);
      const normalizedLanguage = isSupportedLanguage(userProfile.language) ? userProfile.language : FALLBACK_LANGUAGE;
      const normalizedProfile: TUserProfile = hasServerLanguage
        ? { ...userProfile, language: normalizedLanguage }
        : userProfile;
      runInAction(() => {
        this.isLoading = false;
        this.data = normalizedProfile;
        // keep the values that are still being saved
        (Object.keys(this.unsavedFields) as (keyof TUserProfile)[]).forEach((key) =>
          set(this.data, key, this.unsavedFields[key]?.update[key])
        );
      });
      if (hasServerLanguage && !this.unsavedFields.language) {
        void setLanguage(normalizedLanguage);
      }
      return normalizedProfile;
    } catch (error) {
      runInAction(() => {
        this.isLoading = false;
        this.error = createLocalizedErrorState(
          "user-profile-fetch-error",
          "shared_errors.store.user_profile_fetch_failed"
        );
      });
      throw error;
    }
  };

  /**
   * @description updated the user profile information
   * @param {Partial<TUserProfile>} data
   * @returns {Promise<TUserProfile | undefined>}
   */
  updateUserProfile = async (data: Partial<TUserProfile>): Promise<TUserProfile | undefined> => {
    if ("language" in data && !isSupportedLanguage(data.language)) {
      runInAction(() => {
        this.error = createLocalizedErrorState(
          "user-profile-update-error",
          "shared_errors.store.user_profile_update_failed"
        );
      });
      return undefined;
    }

    const keys = Object.keys(data) as (keyof TUserProfile)[];
    // requests for the same field run one after another, so the latest update is also the last one saved
    const earlierRequests = keys.map((key) => this.unsavedFields[key]?.request);
    const request: Promise<TUserProfile> = Promise.allSettled(earlierRequests).then(() =>
      this.userService.updateCurrentUserProfile(data)
    );
    keys.forEach((key) => {
      const pending = this.unsavedFields[key];
      this.unsavedFields[key] = { savedValue: pending ? pending.savedValue : this.data[key], update: data, request };
    });
    let updatedProfile: TUserProfile | undefined;
    try {
      this.mutateUserProfile(data);
      const userProfile = await request;
      keys.forEach((key) => {
        const pending = this.unsavedFields[key];
        if (pending?.update === data) delete this.unsavedFields[key];
        else if (pending) pending.savedValue = data[key];
      });
      updatedProfile = userProfile;
    } catch {
      runInAction(() => {
        keys.forEach((key) => {
          const pending = this.unsavedFields[key];
          // a newer update owns this field
          if (pending?.update !== data) return;
          set(this.data, key, pending.savedValue);
          delete this.unsavedFields[key];
        });
        this.error = createLocalizedErrorState(
          "user-profile-update-error",
          "shared_errors.store.user_profile_update_failed"
        );
      });
      updatedProfile = undefined;
    }

    // once no language update is pending, align the UI with the real saved language
    if (data.language && this.data.language && !this.unsavedFields.language) {
      const nextLanguage = isSupportedLanguage(this.data.language) ? this.data.language : FALLBACK_LANGUAGE;
      if (updatedProfile !== undefined || i18nInstance.language !== nextLanguage) {
        try {
          await setLanguage(nextLanguage);
        } catch (error) {
          console.error("Failed to apply updated language:", error);
          runInAction(() => {
            this.error = createLocalizedErrorState(
              "user-profile-update-error",
              "shared_errors.store.user_profile_update_failed"
            );
          });
          if (updatedProfile !== undefined) {
            throw error;
          }
        }
      }
    }

    return updatedProfile;
  };

  /**
   * @description finishes the user onboarding
   * @returns { void }
   */
  finishUserOnboarding = async (): Promise<void> => {
    try {
      const firstWorkspace = Object.values(this.store.workspaceRoot.workspaces ?? {})?.[0];
      const dataToUpdate: Partial<TUserProfile> = {
        onboarding_step: {
          profile_complete: true,
          workspace_join: true,
          workspace_create: true,
          workspace_invite: true,
        },
        last_workspace_id: firstWorkspace?.id,
      };

      // a step save that is still pending must not overwrite the final steps
      await Promise.allSettled([this.unsavedFields.onboarding_step?.request]);

      // update user onboarding steps
      await this.userService.updateCurrentUserProfile(dataToUpdate);

      // update user onboarding status
      await this.userService.updateUserOnBoard();

      // Wait for user settings to be refreshed with cache-busting before updating onboarding status
      await Promise.all([
        this.fetchUserProfile(),
        this.store.user.userSettings.fetchCurrentUserSettings(true), // Cache-busting enabled
      ]);

      // Only after settings are refreshed, update the user profile store to mark as onboarded
      runInAction(() => {
        this.mutateUserProfile({ ...dataToUpdate, is_onboarded: true });
      });
    } catch (error) {
      runInAction(() => {
        this.error = createLocalizedErrorState(
          "user-profile-onboard-finish-error",
          "shared_errors.store.user_onboarding_finish_failed"
        );
      });
      throw error;
    }
  };

  /**
   * @description updates the user tour completed status
   * @returns @returns {Promise<TUserProfile | undefined>}
   */
  updateTourCompleted = async () => {
    const isUserProfileTourCompleted = this.data.is_tour_completed || false;
    try {
      this.mutateUserProfile({ is_tour_completed: true });
      const userProfile = await this.userService.updateUserTourCompleted();
      return userProfile;
    } catch (error) {
      runInAction(() => {
        this.mutateUserProfile({ is_tour_completed: isUserProfileTourCompleted });
        this.error = createLocalizedErrorState(
          "user-profile-tour-complete-error",
          "shared_errors.store.user_tour_update_failed"
        );
      });
      throw error;
    }
  };

  /**
   * @description updates the user theme
   * @returns @returns {Promise<TUserProfile | undefined>}
   */
  updateUserTheme = async (data: Partial<IUserTheme>) => {
    const currentProfileTheme = cloneDeep(this.data.theme);
    try {
      runInAction(() => {
        Object.keys(data).forEach((key) => {
          const dataKey = key as keyof IUserTheme;
          if (this.data.theme) set(this.data.theme, dataKey, data[dataKey]);
        });
      });
      const userProfile = await this.userService.updateCurrentUserProfile({
        theme: this.data.theme,
      });
      return userProfile;
    } catch (error) {
      runInAction(() => {
        Object.keys(data).forEach((key: string) => {
          const userKey: keyof IUserTheme = key as keyof IUserTheme;
          if (currentProfileTheme) set(this.data.theme, userKey, currentProfileTheme[userKey]);
        });
        this.error = createLocalizedErrorState(
          "user-profile-theme-update-error",
          "shared_errors.store.user_theme_update_failed"
        );
      });
      throw error;
    }
  };
}
