/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { i18nInstance, initPromise, setLanguage } from "@plane/i18n";
import type { TUserProfile } from "@plane/types";
import { executeLanguageSwitch } from "../../helpers/language-switch.helper";
import type { TLanguageSwitchToast, TLanguageSwitchToastKeys } from "../../helpers/language-switch.helper";
import type { CoreRootStore } from "../root.store";
import { ProfileStore } from "./profile.store";

const SETTINGS_TOAST_KEYS: TLanguageSwitchToastKeys = {
  successTitle: "success",
  successMessage: "management.profile.preferences.toasts.language_updated",
  errorTitle: "error",
  errorMessage: "management.profile.preferences.toasts.language_error",
};

const POWER_K_TOAST_KEYS: TLanguageSwitchToastKeys = {
  successTitle: "toast.success",
  successMessage: "power_k.preferences_actions.toast.generic.success",
  errorTitle: "toast.error",
  errorMessage: "power_k.preferences_actions.toast.generic.error",
};

function createStore(initialLanguage: string = "en") {
  const store = new ProfileStore({} as CoreRootStore);
  store.data.language = initialLanguage;
  return store;
}

describe("ProfileStore.updateUserProfile and language switch call chain", () => {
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

    const latestRequestIdRef = { current: 0 };
    const toasts: TLanguageSwitchToast[] = [];
    const staleEnT = (key: string) => String(i18nInstance.t(key, { lng: "en" }));

    const switchedToZh = await executeLanguageSwitch({
      targetLanguage: "zh-CN",
      savedProfileLanguage: store.data.language,
      currentLocale: "en",
      latestRequestIdRef,
      updateUserProfile: store.updateUserProfile,
      fallbackT: staleEnT,
      toastKeys: SETTINGS_TOAST_KEYS,
      onToast: (toast) => toasts.push(toast),
    });

    assert.equal(switchedToZh, true);
    assert.equal(store.data.language, "zh-CN");
    assert.equal(i18nInstance.language, "zh-CN");
    assert.deepEqual(toasts[0], {
      type: "success",
      title: "成功",
      message: "语言已成功更新。",
    });

    const staleZhT = (key: string) => String(i18nInstance.t(key, { lng: "zh-CN" }));
    const switchedToEn = await executeLanguageSwitch({
      targetLanguage: "en",
      savedProfileLanguage: store.data.language,
      currentLocale: "zh-CN",
      latestRequestIdRef,
      updateUserProfile: store.updateUserProfile,
      fallbackT: staleZhT,
      toastKeys: POWER_K_TOAST_KEYS,
      onToast: (toast) => toasts.push(toast),
    });

    assert.equal(switchedToEn, true);
    assert.equal(store.data.language, "en");
    assert.equal(i18nInstance.language, "en");
    assert.deepEqual(toasts[1], {
      type: "success",
      title: "Success!",
      message: "Preferences updated successfully.",
    });
  });

  it("returns undefined, rolls back profile language, and keeps active UI language on API failure", async () => {
    await setLanguage("zh-CN");
    const store = createStore("zh-CN");
    store.userService.updateCurrentUserProfile = async () => {
      throw new Error("network failure");
    };

    const latestRequestIdRef = { current: 0 };
    const toasts: TLanguageSwitchToast[] = [];

    const switched = await executeLanguageSwitch({
      targetLanguage: "en",
      savedProfileLanguage: store.data.language,
      currentLocale: "zh-CN",
      latestRequestIdRef,
      updateUserProfile: store.updateUserProfile,
      fallbackT: (key: string) => String(i18nInstance.t(key, { lng: "zh-CN" })),
      toastKeys: SETTINGS_TOAST_KEYS,
      onToast: (toast) => toasts.push(toast),
    });

    assert.equal(switched, false);
    assert.equal(store.data.language, "zh-CN");
    assert.equal(i18nInstance.language, "zh-CN");
    assert.equal(store.error?.status, "user-profile-update-error");
    assert.deepEqual(toasts, [
      {
        type: "error",
        title: "错误",
        message: "更新语言失败，请重试。",
      },
    ]);
  });

  it("distinguishes saved profile from applied UI language when setLanguage throws, reports error in active language, avoids translating unapplied target language, and allows retry in both settings and Power K", async () => {
    await setLanguage("zh-CN");
    const store = createStore("zh-CN");
    store.userService.updateCurrentUserProfile = async (data: Partial<TUserProfile>) =>
      ({
        ...store.data,
        ...data,
      }) as TUserProfile;

    const originalChangeLanguage = i18nInstance.changeLanguage.bind(i18nInstance);
    const originalT = i18nInstance.t.bind(i18nInstance);
    const originalDocument = (globalThis as { document?: unknown }).document;
    const fakeDocument = { documentElement: { lang: "zh-CN" } };
    (globalThis as { document?: unknown }).document = fakeDocument;

    const requestedTranslateLanguages: Array<string | undefined> = [];
    let shouldFailApply = true;

    i18nInstance.changeLanguage = (async (lng?: string, callback?: Parameters<typeof originalChangeLanguage>[1]) => {
      if (shouldFailApply) {
        throw new Error("chunk load failed");
      }
      return originalChangeLanguage(lng, callback);
    }) as typeof i18nInstance.changeLanguage;

    i18nInstance.t = ((key: string, options?: Record<string, unknown>) => {
      if (options && typeof options.lng === "string") {
        requestedTranslateLanguages.push(options.lng);
      }
      return originalT(key, options as never);
    }) as typeof i18nInstance.t;

    try {
      const settingsRequestIdRef = { current: 0 };
      const settingsToasts: TLanguageSwitchToast[] = [];
      const zhT = (key: string) => String(originalT(key, { lng: "zh-CN" }));

      // 1. Settings entry: API saves "en", setLanguage("en") throws.
      const settingsFirstAttempt = await executeLanguageSwitch({
        targetLanguage: "en",
        savedProfileLanguage: store.data.language,
        currentLocale: "zh-CN",
        latestRequestIdRef: settingsRequestIdRef,
        updateUserProfile: store.updateUserProfile,
        fallbackT: zhT,
        toastKeys: SETTINGS_TOAST_KEYS,
        onToast: (toast) => settingsToasts.push(toast),
      });

      assert.equal(settingsFirstAttempt, false);
      // Real saved state is preserved (no fake backend rollback).
      assert.equal(store.data.language, "en");
      // Active UI language and document.documentElement.lang remain zh-CN.
      assert.equal(i18nInstance.language, "zh-CN");
      assert.equal(fakeDocument.documentElement.lang, "zh-CN");
      assert.equal(store.error?.status, "user-profile-update-error");
      // Never called translation with unapplied target language "en".
      assert.equal(requestedTranslateLanguages.includes("en"), false);
      assert.deepEqual(settingsToasts, [
        {
          type: "error",
          title: "错误",
          message: "更新语言失败，请重试。",
        },
      ]);

      // 2. Power K entry while profile is already "en" and UI is still "zh-CN":
      //    must NOT be skipped, and when setLanguage still fails, must also report error in zh-CN.
      const powerKRequestIdRef = { current: 0 };
      const powerKToasts: TLanguageSwitchToast[] = [];

      const powerKFirstAttempt = await executeLanguageSwitch({
        targetLanguage: "en",
        savedProfileLanguage: store.data.language,
        currentLocale: "zh-CN",
        latestRequestIdRef: powerKRequestIdRef,
        updateUserProfile: store.updateUserProfile,
        fallbackT: zhT,
        toastKeys: POWER_K_TOAST_KEYS,
        onToast: (toast) => powerKToasts.push(toast),
      });

      assert.equal(powerKFirstAttempt, false);
      assert.equal(store.data.language, "en");
      assert.equal(i18nInstance.language, "zh-CN");
      assert.equal(fakeDocument.documentElement.lang, "zh-CN");
      assert.equal(requestedTranslateLanguages.includes("en"), false);
      assert.deepEqual(powerKToasts, [
        {
          type: "error",
          title: "错误！",
          message: "偏好设置更新失败。请重试。",
        },
      ]);

      // 3. Retry after language bundle becomes available: succeeds and emits English success toast.
      shouldFailApply = false;
      const settingsRetry = await executeLanguageSwitch({
        targetLanguage: "en",
        savedProfileLanguage: store.data.language,
        currentLocale: "zh-CN",
        latestRequestIdRef: settingsRequestIdRef,
        updateUserProfile: store.updateUserProfile,
        fallbackT: zhT,
        toastKeys: SETTINGS_TOAST_KEYS,
        onToast: (toast) => settingsToasts.push(toast),
      });

      assert.equal(settingsRetry, true);
      assert.equal(store.data.language, "en");
      assert.equal(i18nInstance.language, "en");
      assert.equal(fakeDocument.documentElement.lang, "en");
      assert.deepEqual(settingsToasts[1], {
        type: "success",
        title: "Success",
        message: "Language updated successfully.",
      });
    } finally {
      i18nInstance.changeLanguage = originalChangeLanguage;
      i18nInstance.t = originalT;
      if (originalDocument === undefined) {
        delete (globalThis as { document?: unknown }).document;
      } else {
        (globalThis as { document?: unknown }).document = originalDocument;
      }
    }
  });

  it("uses newly applied effective language (not stale t closure) when rapid switch 1 succeeds and switch 2 fails", async () => {
    const store = createStore("en");
    let resolveFirst!: (value: TUserProfile) => void;
    let rejectSecond!: (error: Error) => void;
    let callCount = 0;

    store.userService.updateCurrentUserProfile = () => {
      callCount += 1;
      if (callCount === 1) {
        return new Promise<TUserProfile>((resolve) => {
          resolveFirst = resolve;
        });
      }
      return new Promise<TUserProfile>((_resolve, reject) => {
        rejectSecond = reject;
      });
    };

    const latestRequestIdRef = { current: 0 };
    const toasts: TLanguageSwitchToast[] = [];
    // Both overlapping invocations capture a stale English t closure from before any switch completes.
    const staleEnT = (key: string) => String(i18nInstance.t(key, { lng: "en" }));

    const firstPromise = executeLanguageSwitch({
      targetLanguage: "zh-CN",
      savedProfileLanguage: store.data.language,
      currentLocale: "en",
      latestRequestIdRef,
      updateUserProfile: store.updateUserProfile,
      fallbackT: staleEnT,
      toastKeys: SETTINGS_TOAST_KEYS,
      onToast: (toast) => toasts.push(toast),
    });

    const secondPromise = executeLanguageSwitch({
      targetLanguage: "en",
      savedProfileLanguage: store.data.language,
      currentLocale: "en",
      latestRequestIdRef,
      updateUserProfile: store.updateUserProfile,
      fallbackT: staleEnT,
      toastKeys: SETTINGS_TOAST_KEYS,
      onToast: (toast) => toasts.push(toast),
    });

    await new Promise((resolve) => setTimeout(resolve, 0));
    resolveFirst({ ...store.data, language: "zh-CN" });
    const firstResult = await firstPromise;

    // Earlier request is superseded: must not emit a toast or flicker language before second settles.
    assert.equal(firstResult, false);
    assert.equal(toasts.length, 0);

    await new Promise((resolve) => setTimeout(resolve, 0));
    rejectSecond(new Error("second update failed"));
    const secondResult = await secondPromise;

    // Second request failed -> rolled back to first request's real saved language ("zh-CN"),
    // applied "zh-CN" to UI, and emitted the error toast in "zh-CN" (not stale English closure).
    assert.equal(secondResult, false);
    assert.equal(store.data.language, "zh-CN");
    assert.equal(i18nInstance.language, "zh-CN");
    assert.deepEqual(toasts, [
      {
        type: "error",
        title: "错误",
        message: "更新语言失败，请重试。",
      },
    ]);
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
