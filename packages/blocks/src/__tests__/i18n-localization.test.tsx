/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { E_PASSWORD_STRENGTH } from "@plane/constants";
import { TranslationProvider, setLanguage } from "@plane/i18n";
import { getStrengthInfo } from "../auth/password/helper";
import { PasswordStrengthIndicator } from "../auth/password/indicator";
import { PasswordInput } from "../auth/password/password-input";
import { ModuleSelect } from "../property-select/module-select";
import { ProjectSelect } from "../property-select/project-select";
import { Skeleton } from "../skeleton/root";
import { Spinner } from "../spinner/circular-spinner";
import { setToast, toastManager } from "../toast/toast-manager";

afterEach(async () => {
  await act(async () => {
    await setLanguage("en");
  });
});

describe("@plane/blocks localization and live en <-> zh-CN switching", () => {
  it("localizes PasswordInput default placeholder and PasswordStrengthIndicator dynamically", async () => {
    render(
      <TranslationProvider>
        <PasswordInput id="password" value="" onChange={vi.fn()} />
        <PasswordStrengthIndicator password="abc" isFocused />
      </TranslationProvider>
    );

    expect(screen.getByPlaceholderText("Enter your password")).toBeTruthy();
    expect(screen.getByText("Password is too short")).toBeTruthy();

    await act(async () => {
      await setLanguage("zh-CN");
    });

    expect(screen.getByPlaceholderText("请输入密码")).toBeTruthy();
    expect(screen.getByText("密码长度不足")).toBeTruthy();

    await act(async () => {
      await setLanguage("en");
    });

    expect(screen.getByPlaceholderText("Enter your password")).toBeTruthy();
  });

  it("localizes getStrengthInfo across all strength states", async () => {
    expect(getStrengthInfo(E_PASSWORD_STRENGTH.EMPTY).message).toBe("Please enter your password");
    expect(getStrengthInfo(E_PASSWORD_STRENGTH.LENGTH_NOT_VALID).message).toBe("Password is too short");
    expect(getStrengthInfo(E_PASSWORD_STRENGTH.STRENGTH_NOT_VALID).message).toBe("Password is weak");
    expect(getStrengthInfo(E_PASSWORD_STRENGTH.STRENGTH_VALID).message).toBe("Password is strong");

    await setLanguage("zh-CN");

    expect(getStrengthInfo(E_PASSWORD_STRENGTH.EMPTY).message).toBe("请输入您的密码");
    expect(getStrengthInfo(E_PASSWORD_STRENGTH.LENGTH_NOT_VALID).message).toBe("密码长度不足");
    expect(getStrengthInfo(E_PASSWORD_STRENGTH.STRENGTH_NOT_VALID).message).toBe("密码强度较弱");
    expect(getStrengthInfo(E_PASSWORD_STRENGTH.STRENGTH_VALID).message).toBe("密码强度较强");
  });

  it("localizes Skeleton aria-label and Spinner screen-reader text dynamically", async () => {
    render(
      <TranslationProvider>
        <Skeleton>
          <Skeleton.Item width="100px" height="16px" />
        </Skeleton>
        <Spinner />
      </TranslationProvider>
    );

    expect(screen.getByRole("status", { name: "Loading content" })).toBeTruthy();
    expect(screen.getByText("Loading...")).toBeTruthy();

    await act(async () => {
      await setLanguage("zh-CN");
    });

    expect(screen.getByRole("status", { name: "正在加载内容" })).toBeTruthy();
    expect(screen.getByText("加载中...")).toBeTruthy();
  });

  it("localizes ProjectSelect and ModuleSelect multi-select count pills dynamically", async () => {
    render(
      <TranslationProvider>
        <ProjectSelect
          multiple
          variant="pill-sm"
          getValues={() => Promise.resolve({ results: [] })}
          value={[
            { id: "p1", name: "Alpha" },
            { id: "p2", name: "Beta" },
          ]}
          onChange={vi.fn()}
        />
        <ModuleSelect
          multiple
          variant="table-cell"
          getValues={() => Promise.resolve({ results: [] })}
          value={[
            { id: "m1", name: "Core" },
            { id: "m2", name: "UI" },
          ]}
          onChange={vi.fn()}
        />
      </TranslationProvider>
    );

    expect(screen.getByText("2 projects")).toBeTruthy();
    expect(screen.getByText("2 modules")).toBeTruthy();

    await act(async () => {
      await setLanguage("zh-CN");
    });

    expect(screen.getByText("2 个项目")).toBeTruthy();
    expect(screen.getByText("2 个模块")).toBeTruthy();
  });

  it("localizes default loading toast title dynamically via setToast", async () => {
    const addSpy = vi.spyOn(toastManager, "add").mockReturnValue("toast-1");

    setToast({ type: "loading" });
    expect(addSpy).toHaveBeenLastCalledWith(expect.objectContaining({ title: "Loading..." }));

    await setLanguage("zh-CN");
    setToast({ type: "loading" });
    expect(addSpy).toHaveBeenLastCalledWith(expect.objectContaining({ title: "加载中..." }));

    addSpy.mockRestore();
  });
});
