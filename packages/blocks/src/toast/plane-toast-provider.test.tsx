/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { initPromise, setLanguage, TranslationProvider } from "@plane/i18n";
import { PlaneToastProvider } from "./plane-toast-provider";
import { dismissToast, setToast } from "./toast-manager";

describe("PlaneToastProvider accessibility localization", () => {
  const activeToastIds: string[] = [];

  beforeEach(async () => {
    await initPromise;
    await setLanguage("en");
  });

  afterEach(() => {
    for (const id of activeToastIds.splice(0)) {
      dismissToast(id);
    }
  });

  it("updates viewport region aria-label and toast close aria-label across en -> zh-CN -> en without duplicate regions", async () => {
    render(
      <TranslationProvider>
        <PlaneToastProvider>
          <button type="button">Trigger</button>
        </PlaneToastProvider>
      </TranslationProvider>
    );

    act(() => {
      activeToastIds.push(
        setToast({
          type: "success",
          title: "Success",
          message: "Language updated successfully.",
        })
      );
    });

    await waitFor(() => {
      const regions = screen.getAllByRole("region");
      expect(regions).toHaveLength(1);
      expect(regions[0].getAttribute("aria-label")).toBe("Notifications");
      expect(regions[0].getAttribute("aria-live")).toBe("polite");
    });
    expect(document.querySelector('button[aria-label="Close"]')).not.toBeNull();

    await act(async () => {
      await setLanguage("zh-CN");
    });

    await waitFor(() => {
      const regions = screen.getAllByRole("region");
      expect(regions).toHaveLength(1);
      expect(regions[0].getAttribute("aria-label")).toBe("通知");
    });
    expect(document.querySelector('button[aria-label="关闭"]')).not.toBeNull();
    expect(document.querySelector('button[aria-label="Close"]')).toBeNull();

    await act(async () => {
      await setLanguage("en");
    });

    await waitFor(() => {
      const regions = screen.getAllByRole("region");
      expect(regions).toHaveLength(1);
      expect(regions[0].getAttribute("aria-label")).toBe("Notifications");
    });
    expect(document.querySelector('button[aria-label="Close"]')).not.toBeNull();
    expect(document.querySelector('button[aria-label="关闭"]')).toBeNull();
  });

  it("preserves close interaction and error alert semantics", async () => {
    render(
      <TranslationProvider>
        <PlaneToastProvider>
          <div>App shell</div>
        </PlaneToastProvider>
      </TranslationProvider>
    );

    await act(async () => {
      await setLanguage("zh-CN");
    });

    act(() => {
      activeToastIds.push(
        setToast({
          type: "error",
          title: "错误",
          message: "更新语言失败，请重试。",
        })
      );
    });

    await waitFor(() => {
      expect(screen.getByRole("region", { name: "通知" })).toBeTruthy();
      expect(screen.getByRole("alert")).toBeTruthy();
    });

    const closeButton = document.querySelector<HTMLButtonElement>('button[aria-label="关闭"]');
    expect(closeButton).not.toBeNull();
    fireEvent.click(closeButton!);

    await waitFor(() => {
      expect(screen.queryByText("更新语言失败，请重试。")).toBeNull();
    });
  });
});
