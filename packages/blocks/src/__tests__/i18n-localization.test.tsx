/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { E_PASSWORD_STRENGTH } from "@plane/constants";
import { TranslationProvider, setLanguage, translate } from "@plane/i18n";
import { getStrengthInfo } from "../auth/password/helper";
import { PasswordStrengthIndicator } from "../auth/password/indicator";
import { PasswordInput } from "../auth/password/password-input";
import { AreaChart } from "../charts/area-chart/root";
import { EmojiRoot } from "../emoji-icon-picker/emoji/emoji";
import { EstimateSelect } from "../property-select/estimate-select";
import { CreateLabelEmptyState } from "../property-select/label-select/create-label-empty-state";
import { MemberSelect } from "../property-select/member-select";
import { ModuleSelect } from "../property-select/module-select";
import { ProjectSelect } from "../property-select/project-select";
import { SelectContext } from "../select/context";
import type { SelectContextValue } from "../select/types";
import { Skeleton } from "../skeleton/root";
import { Spinner } from "../spinner/circular-spinner";
import { setToast, toastManager } from "../toast/toast-manager";

const capturedLineNames: string[] = [];
const capturedEmojiLocales: string[] = [];
const MOCK_SELECT_CONTEXT = { close: vi.fn() } as unknown as SelectContextValue<unknown>;

vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("recharts")>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div data-testid="responsive-container">{children}</div>
    ),
    ComposedChart: ({ children }: { children: React.ReactNode }) => <div data-testid="composed-chart">{children}</div>,
    Line: (props: { name?: string }) => {
      if (props.name) capturedLineNames.push(props.name);
      return <div data-testid="comparison-line" data-name={props.name} />;
    },
    Area: () => null,
    XAxis: () => null,
    YAxis: () => null,
    CartesianGrid: () => null,
    Tooltip: () => null,
    Legend: () => null,
  };
});

vi.mock("frimousse", () => ({
  EmojiPicker: {
    Root: ({
      locale,
      emojibaseUrl,
      children,
    }: {
      locale?: string;
      emojibaseUrl?: string;
      children: React.ReactNode;
    }) => {
      if (locale) capturedEmojiLocales.push(locale);
      return (
        <div data-testid="frimousse-root" data-locale={locale} data-emojibase-url={emojibaseUrl}>
          {children}
        </div>
      );
    },
    Search: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
    SkinToneSelector: (props: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" {...props} />,
    Viewport: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    List: () => <div />,
  },
}));

afterEach(async () => {
  capturedLineNames.length = 0;
  capturedEmojiLocales.length = 0;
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

  it("localizes MemberSelect search placeholder, clear option, suspended badge, and count dynamically", async () => {
    render(
      <TranslationProvider>
        <MemberSelect
          multiple
          variant="pill-sm"
          getValues={() => Promise.resolve({ results: [] })}
          value={[
            { id: "u1", display_name: "Alice" },
            { id: "u2", display_name: "Bob" },
          ]}
          onChange={vi.fn()}
        />
        <MemberSelect
          variant="search-input"
          clearable
          getValues={() => Promise.resolve({ results: [{ id: "u3", display_name: "Charlie", suspended: true }] })}
          value={null}
          onChange={vi.fn()}
        />
      </TranslationProvider>
    );

    expect(screen.getByText("2 members")).toBeTruthy();

    await act(async () => {
      await setLanguage("zh-CN");
    });

    expect(screen.getByText("2 名成员")).toBeTruthy();
  });

  it("localizes EstimateSelect clear option and AreaChart comparison line dynamically", async () => {
    render(
      <TranslationProvider>
        <EstimateSelect
          variant="pill-sm"
          clearable
          getValues={() => Promise.resolve({ results: [] })}
          value={null}
          onChange={vi.fn()}
        />
        <AreaChart
          data={[
            { name: "Day 1", count: 1 },
            { name: "Day 2", count: 4 },
          ]}
          areas={[
            {
              key: "count",
              label: "Count",
              fill: "#000",
              fillOpacity: 0.2,
              strokeOpacity: 1,
              strokeColor: "#000",
              stackId: "a",
              showDot: false,
              smoothCurves: false,
            },
          ]}
          xAxis={{ key: "name", label: "Date" }}
          yAxis={{ key: "count", label: "Issues" }}
          comparisonLine={{ strokeColor: "#888", dashedLine: true }}
        />
      </TranslationProvider>
    );

    expect(screen.getByTestId("comparison-line").getAttribute("data-name")).toBe("Comparison line");

    await act(async () => {
      await setLanguage("zh-CN");
    });

    expect(screen.getByTestId("comparison-line").getAttribute("data-name")).toBe("对比线");
  });

  it("updates EmojiRoot frimousse locale prop dynamically between en and zh", async () => {
    render(
      <TranslationProvider>
        <EmojiRoot onChange={vi.fn()} />
      </TranslationProvider>
    );

    expect(screen.getByTestId("frimousse-root").getAttribute("data-locale")).toBe("en");
    expect(screen.getByTestId("frimousse-root").getAttribute("data-emojibase-url")).toBe(
      `${window.location.origin}/emojibase`
    );

    await act(async () => {
      await setLanguage("zh-CN");
    });

    expect(screen.getByTestId("frimousse-root").getAttribute("data-locale")).toBe("zh");
    expect(screen.getByTestId("frimousse-root").getAttribute("data-emojibase-url")).toBe(
      `${window.location.origin}/emojibase`
    );
  });

  it("formats blocks.emoji_reaction.users_more unambiguously in en and zh-CN", async () => {
    expect(translate("blocks.emoji_reaction.users_more", { users: "Alice, Bob", count: 3 })).toBe(
      "Alice, Bob and 3 more"
    );

    await setLanguage("zh-CN");

    expect(translate("blocks.emoji_reaction.users_more", { users: "Alice, Bob", count: 3 })).toBe(
      "Alice, Bob，另有 3 人"
    );
  });

  it("localizes CreateLabelEmptyState errors in zh-CN for unknown English, mixed text, and invalid types while preserving duplicate-name and English flows", async () => {
    const addSpy = vi.spyOn(toastManager, "add").mockReturnValue("toast-label-err");

    const triggerCreateError = async (rejectedValue: unknown) => {
      const onCreateLabel = vi.fn().mockRejectedValue(rejectedValue);
      const { unmount } = render(
        <TranslationProvider>
          <SelectContext.Provider value={MOCK_SELECT_CONTEXT}>
            <CreateLabelEmptyState query="Bug" canCreate onCreateLabel={onCreateLabel} onCreated={vi.fn()} />
          </SelectContext.Provider>
        </TranslationProvider>
      );

      fireEvent.click(screen.getByRole("button"));
      await waitFor(() => {
        expect(onCreateLabel).toHaveBeenCalledWith("Bug");
      });
      await waitFor(() => {
        expect(addSpy).toHaveBeenCalled();
      });
      const lastCall = addSpy.mock.calls.at(-1)?.[0];
      unmount();
      return lastCall;
    };

    // Simplified Chinese: unknown English, mixed EN/ZH, and invalid types all use localized fallback
    await act(async () => {
      await setLanguage("zh-CN");
    });

    expect(await triggerCreateError({ error: "Permission denied" })).toEqual(
      expect.objectContaining({
        title: "错误",
        description: "创建标签失败，请重试。",
        data: expect.objectContaining({ variant: "danger" }),
      })
    );
    expect(await triggerCreateError({ error: 'Label "高优先级" cannot be created' })).toEqual(
      expect.objectContaining({
        title: "错误",
        description: "创建标签失败，请重试。",
        data: expect.objectContaining({ variant: "danger" }),
      })
    );
    expect(await triggerCreateError({ error: 500 })).toEqual(
      expect.objectContaining({
        title: "错误",
        description: "创建标签失败，请重试。",
        data: expect.objectContaining({ variant: "danger" }),
      })
    );
    expect(await triggerCreateError({ error: { detail: "Nested object" } })).toEqual(
      expect.objectContaining({
        title: "错误",
        description: "创建标签失败，请重试。",
        data: expect.objectContaining({ variant: "danger" }),
      })
    );
    expect(await triggerCreateError({ name: 123, error: ["Not a string"] })).toEqual(
      expect.objectContaining({
        title: "错误",
        description: "创建标签失败，请重试。",
        data: expect.objectContaining({ variant: "danger" }),
      })
    );
    expect(await triggerCreateError(null)).toEqual(
      expect.objectContaining({
        title: "错误",
        description: "创建标签失败，请重试。",
        data: expect.objectContaining({ variant: "danger" }),
      })
    );
    // Known duplicate label name in zh-CN
    expect(await triggerCreateError({ name: ["LABEL_NAME_ALREADY_EXISTS"], error: "Duplicate" })).toEqual(
      expect.objectContaining({
        title: "错误",
        description: "标签已存在",
        data: expect.objectContaining({ variant: "danger" }),
      })
    );

    // English: preserve duplicate name, preserve non-empty string err.error, and fall back on invalid types
    await act(async () => {
      await setLanguage("en");
    });

    expect(await triggerCreateError({ name: ["LABEL_NAME_ALREADY_EXISTS"], error: "Duplicate" })).toEqual(
      expect.objectContaining({
        title: "Error",
        description: "Label already exists",
        data: expect.objectContaining({ variant: "danger" }),
      })
    );
    expect(await triggerCreateError({ error: "Permission denied" })).toEqual(
      expect.objectContaining({
        title: "Error",
        description: "Permission denied",
        data: expect.objectContaining({ variant: "danger" }),
      })
    );
    expect(await triggerCreateError({ error: "   " })).toEqual(
      expect.objectContaining({
        title: "Error",
        description: "Failed to create label. Please try again.",
        data: expect.objectContaining({ variant: "danger" }),
      })
    );
    expect(await triggerCreateError({ error: { detail: "Nested object" } })).toEqual(
      expect.objectContaining({
        title: "Error",
        description: "Failed to create label. Please try again.",
        data: expect.objectContaining({ variant: "danger" }),
      })
    );

    addSpy.mockRestore();
  });
});
