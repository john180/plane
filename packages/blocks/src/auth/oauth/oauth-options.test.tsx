/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TranslationProvider, setLanguage } from "@plane/i18n";
import { OAuthOptions } from "./oauth-options";

describe("OAuthOptions localization and behavior", () => {
  it("switches the divider copy between en and zh-CN while preserving brand labels, compact mode, showDivider, and click handlers", async () => {
    const onGitHubClick = vi.fn();
    const onGoogleClick = vi.fn();
    const onDisabledClick = vi.fn();

    const options = [
      {
        id: "github",
        text: "Continue with GitHub",
        icon: <span data-testid="github-icon">GH</span>,
        onClick: onGitHubClick,
        enabled: true,
      },
      {
        id: "google",
        text: "Continue with Google",
        icon: <span data-testid="google-icon">G</span>,
        onClick: onGoogleClick,
        enabled: true,
      },
      {
        id: "disabled-provider",
        text: "Disabled Provider",
        icon: <span data-testid="disabled-icon">X</span>,
        onClick: onDisabledClick,
        enabled: false,
      },
    ];

    await setLanguage("en");

    const { rerender } = render(
      <TranslationProvider>
        <OAuthOptions options={options} />
      </TranslationProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("or")).toBeTruthy();
    });
    expect(screen.getByText("Continue with GitHub")).toBeTruthy();
    expect(screen.getByText("Continue with Google")).toBeTruthy();
    expect(screen.queryByText("Disabled Provider")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Continue with GitHub/i }));
    expect(onGitHubClick).toHaveBeenCalledTimes(1);

    await act(async () => {
      await setLanguage("zh-CN");
    });

    await waitFor(() => {
      expect(screen.getByText("或")).toBeTruthy();
    });
    expect(screen.queryByText("or")).toBeNull();
    expect(screen.getByText("Continue with GitHub")).toBeTruthy();

    await act(async () => {
      await setLanguage("en");
    });

    await waitFor(() => {
      expect(screen.getByText("or")).toBeTruthy();
    });

    // compact mode preserves aria-label and icon while keeping divider localized
    rerender(
      <TranslationProvider>
        <OAuthOptions options={options} compact showDivider />
      </TranslationProvider>
    );
    expect(screen.getByRole("button", { name: "Continue with GitHub" })).toBeTruthy();
    expect(screen.getByText("or")).toBeTruthy();

    // showDivider=false hides divider completely
    rerender(
      <TranslationProvider>
        <OAuthOptions options={options} showDivider={false} />
      </TranslationProvider>
    );
    expect(screen.queryByText("or")).toBeNull();
    expect(screen.queryByText("或")).toBeNull();
  });
});
