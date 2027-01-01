/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { i18nInstance, initPromise, setLanguage } from "@plane/i18n";
import type { TUserProfile } from "@plane/types";
import type { CoreRootStore } from "../root.store";
import { ProfileStore } from "./profile.store";

function createStore(initialLanguage: string = "en") {
  const store = new ProfileStore({} as CoreRootStore);
  store.data.language = initialLanguage;
  return store;
}

describe("ProfileStore.updateUserProfile language switching timing and rollback", () => {
  beforeEach(async () => {
    await initPromise;
    await setLanguage("en");
  });

  it("awaits setLanguage before resolving updateUserProfile across en -> zh-CN -> en", async () => {
    const store = createStore("en");
    store.userService.updateCurrentUserProfile = async (data: Partial<TUserProfile>) =>
      ({
        ...store.data,
        ...data,
      }) as TUserProfile;

    const zhProfile = await store.updateUserProfile({ language: "zh-CN" });
    assert.ok(zhProfile);
    assert.equal(store.data.language, "zh-CN");
    assert.equal(i18nInstance.language, "zh-CN");
    assert.equal(i18nInstance.t("success", { lng: "zh-CN" }), "成功");
    assert.equal(
      i18nInstance.t("management.profile.preferences.toasts.language_updated", { lng: "zh-CN" }),
      "语言已成功更新。"
    );

    const enProfile = await store.updateUserProfile({ language: "en" });
    assert.ok(enProfile);
    assert.equal(store.data.language, "en");
    assert.equal(i18nInstance.language, "en");
    assert.equal(i18nInstance.t("success", { lng: "en" }), "Success");
    assert.equal(
      i18nInstance.t("management.profile.preferences.toasts.language_updated", { lng: "en" }),
      "Language updated successfully."
    );
  });

  it("returns undefined, rolls back profile language, and keeps active UI language on failure", async () => {
    await setLanguage("zh-CN");
    const store = createStore("zh-CN");
    store.userService.updateCurrentUserProfile = async () => {
      throw new Error("network failure");
    };

    const result = await store.updateUserProfile({ language: "en" });
    assert.equal(result, undefined);
    assert.equal(store.data.language, "zh-CN");
    assert.equal(i18nInstance.language, "zh-CN");
    assert.equal(store.error?.status, "user-profile-update-error");
  });

  it("prevents intermediate language flicker during rapid overlapping language switches", async () => {
    const store = createStore("en");
    let resolveFirst!: (value: TUserProfile) => void;
    let callCount = 0;

    store.userService.updateCurrentUserProfile = (data: Partial<TUserProfile>) => {
      callCount += 1;
      if (callCount === 1) {
        return new Promise<TUserProfile>((resolve) => {
          resolveFirst = resolve;
        });
      }
      return Promise.resolve({
        ...store.data,
        ...data,
      } as TUserProfile);
    };

    const firstPromise = store.updateUserProfile({ language: "zh-CN" });
    const secondPromise = store.updateUserProfile({ language: "en" });

    await new Promise((resolve) => setTimeout(resolve, 0));
    resolveFirst({ ...store.data, language: "zh-CN" });
    await firstPromise;
    // First update is superseded by second update, so language must not flicker to zh-CN.
    assert.equal(i18nInstance.language, "en");

    const finalProfile = await secondPromise;
    assert.ok(finalProfile);
    assert.equal(store.data.language, "en");
    assert.equal(i18nInstance.language, "en");
  });

  it("rejects unsupported languages without calling the API or mutating language state", async () => {
    const store = createStore("en");
    let called = false;
    store.userService.updateCurrentUserProfile = async () => {
      called = true;
      return store.data;
    };

    const result = await store.updateUserProfile({ language: "fr" });
    assert.equal(result, undefined);
    assert.equal(called, false);
    assert.equal(store.data.language, "en");
    assert.equal(i18nInstance.language, "en");
  });
});
