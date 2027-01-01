/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { initPromise, setLanguage, TranslationProvider } from "@plane/i18n";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { AuthBanner } from "../../../apps/space/components/account/auth-forms/auth-banner";

describe("Space AuthBanner dismissLabel localization", () => {
  beforeAll(async () => {
    await initPromise;
  });

  afterEach(async () => {
    await setLanguage("en");
  });

  it("renders nothing when bannerData is undefined", async () => {
    await setLanguage("zh-CN");
    const { container } = render(
      <TranslationProvider>
        <AuthBanner bannerData={undefined} />
      </TranslationProvider>
    );

    expect(container.innerHTML).toBe("");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("renders localized dismissLabel and updates live when switching between zh-CN and en", async () => {
    await setLanguage("zh-CN");
    const handleBannerData = vi.fn();

    render(
      <TranslationProvider>
        <AuthBanner
          bannerData={{
            type: "banner_alert" as never,
            title: "Error",
            message: "登录凭证无效，请重试。",
          }}
          handleBannerData={handleBannerData}
        />
      </TranslationProvider>
    );

    expect(screen.getByText("登录凭证无效，请重试。")).toBeTruthy();

    const zhDismissButton = screen.getByRole("button", { name: "关闭" });
    expect(zhDismissButton.getAttribute("aria-label")).toBe("关闭");
    expect(screen.queryByRole("button", { name: "Dismiss" })).toBeNull();

    await act(async () => {
      await setLanguage("en");
    });

    const enDismissButton = screen.getByRole("button", { name: "Close" });
    expect(enDismissButton.getAttribute("aria-label")).toBe("Close");
    expect(screen.queryByRole("button", { name: "Dismiss" })).toBeNull();

    await act(async () => {
      await setLanguage("zh-CN");
    });

    const switchedBackButton = screen.getByRole("button", { name: "关闭" });
    expect(switchedBackButton.getAttribute("aria-label")).toBe("关闭");

    const user = userEvent.setup();
    await user.click(switchedBackButton);
    expect(handleBannerData).toHaveBeenCalledTimes(1);
    expect(handleBannerData).toHaveBeenCalledWith(undefined);
  });
});
