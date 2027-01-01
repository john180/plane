/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { initPromise, setLanguage, TranslationProvider } from "@plane/i18n";
import type { IUser, IWorkspace } from "@plane/types";
import { SPECIAL_CHARACTERS } from "@plane/utils";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockWorkspaceSlugCheck,
  mockCreateWorkspace,
  mockFetchWorkspaces,
  mockUpdateUserProfile,
  mockFetchCurrentUserSettings,
  mockRouterBack,
  mockSetToast,
} = vi.hoisted(() => ({
  mockWorkspaceSlugCheck: vi.fn<(slug: string) => Promise<{ status: boolean }>>(),
  mockCreateWorkspace: vi.fn<(data: IWorkspace) => Promise<IWorkspace>>(),
  mockFetchWorkspaces: vi.fn<() => Promise<void>>(),
  mockUpdateUserProfile: vi.fn<() => Promise<void>>(),
  mockFetchCurrentUserSettings: vi.fn<() => Promise<void>>(),
  mockRouterBack: vi.fn(),
  mockSetToast: vi.fn(),
}));

vi.mock("@plane/blocks/toast", () => ({
  setToast: (...args: unknown[]) => mockSetToast(...args),
}));

vi.mock("@/services/workspace.service", () => ({
  WorkspaceService: class MockWorkspaceService {
    workspaceSlugCheck(slug: string) {
      return mockWorkspaceSlugCheck(slug);
    }
  },
}));

vi.mock("@/hooks/store/use-workspace", () => ({
  useWorkspace: () => ({
    createWorkspace: mockCreateWorkspace,
    fetchWorkspaces: mockFetchWorkspaces,
  }),
}));

vi.mock("@/hooks/store/use-instance", () => ({
  useInstance: () => ({
    config: { is_workspace_creation_disabled: false },
  }),
}));

vi.mock("@/hooks/store/user", () => ({
  useUserProfile: () => ({
    updateUserProfile: mockUpdateUserProfile,
  }),
  useUserSettings: () => ({
    fetchCurrentUserSettings: mockFetchCurrentUserSettings,
  }),
}));

vi.mock("@/hooks/use-app-router", () => ({
  useAppRouter: () => ({
    back: mockRouterBack,
  }),
}));

import { CreateWorkspace } from "../../../apps/web/components/onboarding/create-workspace";
import { WorkspaceCreateStep } from "../../../apps/web/components/onboarding/steps/workspace/create";
import { CreateWorkspaceForm } from "../../../apps/web/components/workspace/create-workspace-form";

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const mockUser = { id: "user-1" } as IUser;

async function selectOnboardingOrgSize() {
  const trigger = document.getElementById("organization_size");
  expect(trigger).not.toBeNull();
  fireEvent.click(trigger as HTMLElement);
  const option = await screen.findByText("2-10");
  fireEvent.click(option);
}

describe("Workspace creation forms slug validation & taken-URL state regressions", () => {
  beforeAll(async () => {
    await initPromise;
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    mockWorkspaceSlugCheck.mockResolvedValue({ status: true });
    mockCreateWorkspace.mockResolvedValue({ id: "ws-1" } as IWorkspace);
    mockFetchWorkspaces.mockResolvedValue(undefined);
    mockUpdateUserProfile.mockResolvedValue(undefined);
    mockFetchCurrentUserSettings.mockResolvedValue(undefined);
    await setLanguage("zh-CN");
  });

  afterEach(async () => {
    await setLanguage("en");
  });

  describe("CreateWorkspaceForm", () => {
    it("clears required error after manual URL clear -> name auto-fill -> language switch", async () => {
      const setDefaultValues = vi.fn();
      const { container } = render(
        <TranslationProvider>
          <CreateWorkspaceForm
            defaultValues={{ name: "Alpha", slug: "alpha", organization_size: "2-10" }}
            setDefaultValues={setDefaultValues}
          />
        </TranslationProvider>
      );

      const nameInput = container.querySelector<HTMLInputElement>("#workspaceName")!;
      const urlInput = container.querySelector<HTMLInputElement>("#workspaceUrl")!;

      fireEvent.change(urlInput, { target: { value: "" } });
      await waitFor(() => {
        expect(screen.getByText("URL 为必填项")).toBeTruthy();
      });

      fireEvent.change(nameInput, { target: { value: "Abc" } });
      await waitFor(() => {
        expect(urlInput.value).toBe("abc");
        expect(screen.queryByText("URL 为必填项")).toBeNull();
      });

      await act(async () => {
        await setLanguage("en");
      });

      expect(screen.queryByText("Slug is required")).toBeNull();
      expect(screen.queryByText("URL 为必填项")).toBeNull();
      expect(container.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(false);
    });

    it("clears special-character error on x# -> valid slug and keeps no stale error across language switch", async () => {
      const setDefaultValues = vi.fn();
      const { container } = render(
        <TranslationProvider>
          <CreateWorkspaceForm
            defaultValues={{ name: "Alpha", slug: "alpha", organization_size: "2-10" }}
            setDefaultValues={setDefaultValues}
          />
        </TranslationProvider>
      );

      const nameInput = container.querySelector<HTMLInputElement>("#workspaceName")!;
      const urlInput = container.querySelector<HTMLInputElement>("#workspaceUrl")!;

      fireEvent.change(urlInput, { target: { value: "x#" } });
      await waitFor(() => {
        expect(container.textContent).toContain(SPECIAL_CHARACTERS);
      });

      await act(async () => {
        await setLanguage("en");
      });
      expect(container.textContent).toContain(`Slug cannot contain special characters like ${SPECIAL_CHARACTERS}`);

      await act(async () => {
        await setLanguage("zh-CN");
      });
      fireEvent.change(nameInput, { target: { value: "Abc" } });
      await waitFor(() => {
        expect(urlInput.value).toBe("abc");
        expect(container.textContent).not.toContain(SPECIAL_CHARACTERS);
      });

      await act(async () => {
        await setLanguage("en");
      });
      expect(container.textContent).not.toContain(SPECIAL_CHARACTERS);
      expect(container.textContent).not.toContain("Special characters");
    });

    it("scopes taken-URL error to the checked slug and ignores stale async slug check responses", async () => {
      const setDefaultValues = vi.fn();
      mockWorkspaceSlugCheck.mockResolvedValueOnce({ status: false });

      const { container } = render(
        <TranslationProvider>
          <CreateWorkspaceForm
            defaultValues={{ name: "Taken", slug: "taken", organization_size: "2-10" }}
            setDefaultValues={setDefaultValues}
          />
        </TranslationProvider>
      );

      const nameInput = container.querySelector<HTMLInputElement>("#workspaceName")!;
      const urlInput = container.querySelector<HTMLInputElement>("#workspaceUrl")!;
      const form = container.querySelector("form")!;

      // Ensure form is valid and submit
      fireEvent.change(nameInput, { target: { value: "Taken" } });
      await waitFor(() => {
        expect(urlInput.value).toBe("taken");
      });
      fireEvent.submit(form);

      await waitFor(() => {
        expect(screen.getByText("工作区 URL 已被占用！")).toBeTruthy();
      });

      // Editing URL clears the taken message immediately
      fireEvent.change(urlInput, { target: { value: "fresh" } });
      await waitFor(() => {
        expect(screen.queryByText("工作区 URL 已被占用！")).toBeNull();
      });

      // Async race: slow check for "slow-taken" resolves after user edits slug to "newer-slug"
      const deferred = createDeferred<{ status: boolean }>();
      mockWorkspaceSlugCheck.mockReturnValueOnce(deferred.promise);

      fireEvent.change(urlInput, { target: { value: "slow-taken" } });
      await waitFor(() => {
        expect(urlInput.value).toBe("slow-taken");
      });
      fireEvent.submit(form);

      await waitFor(() => {
        expect(mockWorkspaceSlugCheck).toHaveBeenCalledWith("slow-taken");
      });

      // User changes name -> auto-fills slug to "newer-slug" while old request is still pending
      fireEvent.change(nameInput, { target: { value: "Newer Slug" } });
      await waitFor(() => {
        expect(urlInput.value).toBe("newer-slug");
      });

      // Old request resolves as taken -> must NOT overwrite newer slug
      await act(async () => {
        deferred.resolve({ status: false });
        await deferred.promise;
      });

      expect(screen.queryByText("工作区 URL 已被占用！")).toBeNull();
      await act(async () => {
        await setLanguage("en");
      });
      expect(screen.queryByText("Workspace URL is already taken!")).toBeNull();
    });
  });

  describe("Onboarding CreateWorkspace", () => {
    it("clears stale required, special-character, and taken-URL errors across edits and language switches", async () => {
      const { container } = render(
        <TranslationProvider>
          <CreateWorkspace
            stepChange={vi.fn().mockResolvedValue(undefined)}
            user={mockUser}
            invitedWorkspaces={0}
            handleCurrentViewChange={vi.fn()}
          />
        </TranslationProvider>
      );

      const nameInput = container.querySelector<HTMLInputElement>("#name")!;
      const urlInput = container.querySelector<HTMLInputElement>("#slug")!;
      const form = container.querySelector("form")!;

      // 1. Clear URL -> Name auto-fill -> language switch
      fireEvent.change(nameInput, { target: { value: "Alpha" } });
      fireEvent.change(urlInput, { target: { value: "" } });
      await waitFor(() => {
        expect(screen.getByText("URL 为必填项")).toBeTruthy();
      });

      fireEvent.change(nameInput, { target: { value: "Abc" } });
      await waitFor(() => {
        expect(urlInput.value).toBe("abc");
        expect(screen.queryByText("URL 为必填项")).toBeNull();
      });

      await act(async () => {
        await setLanguage("en");
      });
      expect(screen.queryByText("Slug is required")).toBeNull();

      // 2. Illegal x# -> valid -> language switch
      await act(async () => {
        await setLanguage("zh-CN");
      });
      fireEvent.change(urlInput, { target: { value: "x#" } });
      await waitFor(() => {
        expect(container.textContent).toContain(SPECIAL_CHARACTERS);
      });

      fireEvent.change(nameInput, { target: { value: "Valid Name" } });
      await waitFor(() => {
        expect(urlInput.value).toBe("valid-name");
        expect(container.textContent).not.toContain(SPECIAL_CHARACTERS);
      });

      await act(async () => {
        await setLanguage("en");
      });
      expect(container.textContent).not.toContain(SPECIAL_CHARACTERS);

      // 3. Taken URL -> change to another value -> no stale taken message (including async race)
      await act(async () => {
        await setLanguage("zh-CN");
      });
      await selectOnboardingOrgSize();

      const deferred = createDeferred<{ status: boolean }>();
      mockWorkspaceSlugCheck.mockReturnValueOnce(deferred.promise);
      fireEvent.submit(form);

      await waitFor(() => {
        expect(mockWorkspaceSlugCheck).toHaveBeenCalledWith("valid-name");
      });

      fireEvent.change(urlInput, { target: { value: "another-slug" } });
      await act(async () => {
        deferred.resolve({ status: false });
        await deferred.promise;
      });
      expect(screen.queryByText("工作区 URL 已被占用！")).toBeNull();

      // Direct taken response then cleared by editing URL
      mockWorkspaceSlugCheck.mockResolvedValueOnce({ status: false });
      fireEvent.submit(form);
      await waitFor(() => {
        expect(screen.getByText("工作区 URL 已被占用！")).toBeTruthy();
      });

      fireEvent.change(nameInput, { target: { value: "Clean Workspace" } });
      await waitFor(() => {
        expect(urlInput.value).toBe("clean-workspace");
        expect(screen.queryByText("工作区 URL 已被占用！")).toBeNull();
      });
    });
  });

  describe("Onboarding WorkspaceCreateStep", () => {
    it("clears stale required, special-character, and taken-URL errors across edits and language switches", async () => {
      const { container } = render(
        <TranslationProvider>
          <WorkspaceCreateStep user={mockUser} onComplete={vi.fn()} handleCurrentViewChange={vi.fn()} />
        </TranslationProvider>
      );

      const nameInput = container.querySelector<HTMLInputElement>("#name")!;
      const urlInput = container.querySelector<HTMLInputElement>("#slug")!;
      const form = container.querySelector("form")!;

      // 1. Clear URL -> Name auto-fill -> language switch
      fireEvent.change(nameInput, { target: { value: "Alpha" } });
      fireEvent.change(urlInput, { target: { value: "" } });
      await waitFor(() => {
        expect(screen.getByText("URL 为必填项")).toBeTruthy();
      });

      fireEvent.change(nameInput, { target: { value: "Abc" } });
      await waitFor(() => {
        expect(urlInput.value).toBe("abc");
        expect(screen.queryByText("URL 为必填项")).toBeNull();
      });

      await act(async () => {
        await setLanguage("en");
      });
      expect(screen.queryByText("Slug is required")).toBeNull();

      // 2. Illegal x# -> valid -> language switch
      await act(async () => {
        await setLanguage("zh-CN");
      });
      fireEvent.change(urlInput, { target: { value: "x#" } });
      await waitFor(() => {
        expect(container.textContent).toContain(SPECIAL_CHARACTERS);
      });

      fireEvent.change(urlInput, { target: { value: "good-slug" } });
      await waitFor(() => {
        expect(urlInput.value).toBe("good-slug");
        expect(container.textContent).not.toContain(SPECIAL_CHARACTERS);
      });

      await act(async () => {
        await setLanguage("en");
      });
      expect(container.textContent).not.toContain(SPECIAL_CHARACTERS);

      // 3. Taken URL -> change to another value -> no stale taken message (including async race)
      await act(async () => {
        await setLanguage("zh-CN");
      });
      fireEvent.click(screen.getByText("2-10"));

      mockWorkspaceSlugCheck.mockResolvedValueOnce({ status: false });
      fireEvent.submit(form);
      await waitFor(() => {
        expect(screen.getByText("工作区 URL 已被占用！")).toBeTruthy();
      });

      fireEvent.change(urlInput, { target: { value: "different-slug" } });
      await waitFor(() => {
        expect(screen.queryByText("工作区 URL 已被占用！")).toBeNull();
      });

      // Async race: slow check for "different-slug" resolves after user edits name -> "fresh-step"
      const deferred = createDeferred<{ status: boolean }>();
      mockWorkspaceSlugCheck.mockReturnValueOnce(deferred.promise);
      fireEvent.submit(form);

      await waitFor(() => {
        expect(mockWorkspaceSlugCheck).toHaveBeenCalledWith("different-slug");
      });

      fireEvent.change(nameInput, { target: { value: "Fresh Step" } });
      await waitFor(() => {
        expect(urlInput.value).toBe("fresh-step");
      });

      await act(async () => {
        deferred.resolve({ status: false });
        await deferred.promise;
      });

      expect(screen.queryByText("工作区 URL 已被占用！")).toBeNull();
    });
  });

  describe("Dynamic locale re-translation for name, organization_size, and manual space-in-URL across all three forms", () => {
    it("CreateWorkspaceForm: re-translates name (required, X#, >80), organization_size required, and manual space URL across en -> zh-CN -> en and clears on fix", async () => {
      await setLanguage("en");
      const setDefaultValues = vi.fn();
      const { container } = render(
        <TranslationProvider>
          <CreateWorkspaceForm
            defaultValues={{ name: "Alpha", slug: "alpha", organization_size: "" }}
            setDefaultValues={setDefaultValues}
          />
        </TranslationProvider>
      );

      const nameInput = container.querySelector<HTMLInputElement>("#workspaceName")!;
      const urlInput = container.querySelector<HTMLInputElement>("#workspaceUrl")!;
      const form = container.querySelector("form")!;

      // 1. Trigger organization_size required error on submit in English -> zh-CN -> en -> fix
      fireEvent.submit(form);
      await waitFor(() => {
        expect(screen.getByText("This field is required")).toBeTruthy();
      });

      await act(async () => {
        await setLanguage("zh-CN");
      });
      expect(screen.getByText("此字段为必填项")).toBeTruthy();
      expect(screen.queryByText("This field is required")).toBeNull();

      await act(async () => {
        await setLanguage("en");
      });
      expect(screen.getByText("This field is required")).toBeTruthy();
      expect(screen.queryByText("此字段为必填项")).toBeNull();

      const selectTrigger = container.querySelector<HTMLButtonElement>('button[type="button"]');
      expect(selectTrigger).not.toBeNull();
      fireEvent.click(selectTrigger as HTMLElement);
      const option = await screen.findByText("2-10");
      fireEvent.click(option);
      await waitFor(() => {
        expect(screen.queryByText("This field is required")).toBeNull();
      });

      // 2. Empty name in English -> zh-CN -> en -> fix (no mixed English + Chinese side-by-side)
      fireEvent.change(nameInput, { target: { value: "" } });
      await waitFor(() => {
        expect(screen.getByText("This field is required")).toBeTruthy();
        expect(screen.getByText("Slug is required")).toBeTruthy();
      });

      await act(async () => {
        await setLanguage("zh-CN");
      });
      expect(screen.getByText("此字段为必填项")).toBeTruthy();
      expect(screen.getByText("URL 为必填项")).toBeTruthy();
      expect(screen.queryByText("This field is required")).toBeNull();
      expect(screen.queryByText("Slug is required")).toBeNull();

      await act(async () => {
        await setLanguage("en");
      });
      expect(screen.getByText("This field is required")).toBeTruthy();
      expect(screen.getByText("Slug is required")).toBeTruthy();

      fireEvent.change(nameInput, { target: { value: "Alpha" } });
      await waitFor(() => {
        expect(screen.queryByText("This field is required")).toBeNull();
        expect(screen.queryByText("Slug is required")).toBeNull();
      });

      // 3. Special characters X# in English -> zh-CN -> en -> fix
      fireEvent.change(nameInput, { target: { value: "X#" } });
      await waitFor(() => {
        expect(
          screen.getByText(`Workspace name cannot contain special characters like ${SPECIAL_CHARACTERS}`)
        ).toBeTruthy();
      });

      await act(async () => {
        await setLanguage("zh-CN");
      });
      expect(screen.getByText(`工作区名称不能包含 ${SPECIAL_CHARACTERS} 等特殊字符`)).toBeTruthy();
      expect(
        screen.queryByText(`Workspace name cannot contain special characters like ${SPECIAL_CHARACTERS}`)
      ).toBeNull();

      await act(async () => {
        await setLanguage("en");
      });
      expect(
        screen.getByText(`Workspace name cannot contain special characters like ${SPECIAL_CHARACTERS}`)
      ).toBeTruthy();

      fireEvent.change(nameInput, { target: { value: "Alpha" } });
      await waitFor(() => {
        expect(
          screen.queryByText(`Workspace name cannot contain special characters like ${SPECIAL_CHARACTERS}`)
        ).toBeNull();
      });

      // 4. Over 80 characters in English -> zh-CN -> en -> fix
      fireEvent.change(nameInput, { target: { value: "a".repeat(81) } });
      await waitFor(() => {
        expect(screen.getByText("Limit your name to 80 characters.")).toBeTruthy();
      });

      await act(async () => {
        await setLanguage("zh-CN");
      });
      expect(screen.getByText("名称限制在 80 个字符以内。")).toBeTruthy();
      expect(screen.queryByText("Limit your name to 80 characters.")).toBeNull();

      await act(async () => {
        await setLanguage("en");
      });
      expect(screen.getByText("Limit your name to 80 characters.")).toBeTruthy();

      fireEvent.change(nameInput, { target: { value: "Alpha" } });
      await waitFor(() => {
        expect(screen.queryByText("Limit your name to 80 characters.")).toBeNull();
      });

      // 5. Manual URL input with spaces ("xx aa") clearly explains spaces are not supported without relaxing rule
      fireEvent.change(urlInput, { target: { value: "xx aa" } });
      await waitFor(() => {
        expect(urlInput.value).toBe("xx-aa");
        expect(
          screen.getByText(
            "URL cannot contain spaces. Use letters, numbers, hyphens ('-'), or underscores ('_') instead."
          )
        ).toBeTruthy();
      });

      await act(async () => {
        await setLanguage("zh-CN");
      });
      expect(screen.getByText("URL 不能包含空格，请仅使用字母、数字、连字符（“-”）或下划线（“_”）。")).toBeTruthy();
      expect(
        screen.queryByText(
          "URL cannot contain spaces. Use letters, numbers, hyphens ('-'), or underscores ('_') instead."
        )
      ).toBeNull();

      await act(async () => {
        await setLanguage("en");
      });
      expect(
        screen.getByText(
          "URL cannot contain spaces. Use letters, numbers, hyphens ('-'), or underscores ('_') instead."
        )
      ).toBeTruthy();

      fireEvent.change(urlInput, { target: { value: "xxaa" } });
      await waitFor(() => {
        expect(
          screen.queryByText(
            "URL cannot contain spaces. Use letters, numbers, hyphens ('-'), or underscores ('_') instead."
          )
        ).toBeNull();
      });
    });

    it("Onboarding CreateWorkspace: re-translates name, organization_size, and manual space URL across en -> zh-CN -> en and clears on fix", async () => {
      await setLanguage("en");
      const { container } = render(
        <TranslationProvider>
          <CreateWorkspace
            stepChange={vi.fn().mockResolvedValue(undefined)}
            user={mockUser}
            invitedWorkspaces={0}
            handleCurrentViewChange={vi.fn()}
          />
        </TranslationProvider>
      );

      const nameInput = container.querySelector<HTMLInputElement>("#name")!;
      const urlInput = container.querySelector<HTMLInputElement>("#slug")!;
      const form = container.querySelector("form")!;

      // 1. Trigger organization_size required error on submit in English -> zh-CN -> en -> fix
      fireEvent.change(nameInput, { target: { value: "Alpha" } });
      fireEvent.submit(form);
      await waitFor(() => {
        expect(screen.getByText("This field is required")).toBeTruthy();
      });

      await act(async () => {
        await setLanguage("zh-CN");
      });
      expect(screen.getByText("此字段为必填项")).toBeTruthy();
      expect(screen.queryByText("This field is required")).toBeNull();

      await act(async () => {
        await setLanguage("en");
      });
      expect(screen.getByText("This field is required")).toBeTruthy();

      await selectOnboardingOrgSize();
      await waitFor(() => {
        expect(screen.queryByText("This field is required")).toBeNull();
      });

      // 2. Empty name in English -> zh-CN -> en -> fix
      fireEvent.change(nameInput, { target: { value: "" } });
      await waitFor(() => {
        expect(screen.getByText("This field is required")).toBeTruthy();
        expect(screen.getByText("Slug is required")).toBeTruthy();
      });

      await act(async () => {
        await setLanguage("zh-CN");
      });
      expect(screen.getByText("此字段为必填项")).toBeTruthy();
      expect(screen.getByText("URL 为必填项")).toBeTruthy();
      expect(screen.queryByText("This field is required")).toBeNull();

      await act(async () => {
        await setLanguage("en");
      });
      expect(screen.getByText("This field is required")).toBeTruthy();

      // 3. Special characters X# -> zh-CN -> en
      fireEvent.change(nameInput, { target: { value: "X#" } });
      await waitFor(() => {
        expect(
          screen.getByText(`Workspace name cannot contain special characters like ${SPECIAL_CHARACTERS}`)
        ).toBeTruthy();
      });
      await act(async () => {
        await setLanguage("zh-CN");
      });
      expect(screen.getByText(`工作区名称不能包含 ${SPECIAL_CHARACTERS} 等特殊字符`)).toBeTruthy();
      await act(async () => {
        await setLanguage("en");
      });
      expect(
        screen.getByText(`Workspace name cannot contain special characters like ${SPECIAL_CHARACTERS}`)
      ).toBeTruthy();

      // 4. Over 80 chars -> zh-CN -> en -> fix
      fireEvent.change(nameInput, { target: { value: "a".repeat(81) } });
      await waitFor(() => {
        expect(screen.getByText("Limit your name to 80 characters.")).toBeTruthy();
      });
      await act(async () => {
        await setLanguage("zh-CN");
      });
      expect(screen.getByText("名称限制在 80 个字符以内。")).toBeTruthy();
      await act(async () => {
        await setLanguage("en");
      });
      expect(screen.getByText("Limit your name to 80 characters.")).toBeTruthy();

      fireEvent.change(nameInput, { target: { value: "Alpha" } });
      await waitFor(() => {
        expect(screen.queryByText("Limit your name to 80 characters.")).toBeNull();
      });

      // 5. Manual URL input with spaces ("xx aa") -> disabled submit & clear space error across en -> zh-CN -> en -> fix
      fireEvent.change(urlInput, { target: { value: "xx aa" } });
      await waitFor(() => {
        expect(urlInput.value).toBe("xx-aa");
        expect(
          screen.getByText(
            "URL cannot contain spaces. Use letters, numbers, hyphens ('-'), or underscores ('_') instead."
          )
        ).toBeTruthy();
        expect(container.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);
      });

      await act(async () => {
        await setLanguage("zh-CN");
      });
      expect(screen.getByText("URL 不能包含空格，请仅使用字母、数字、连字符（“-”）或下划线（“_”）。")).toBeTruthy();

      await act(async () => {
        await setLanguage("en");
      });
      fireEvent.change(urlInput, { target: { value: "xxaa" } });
      await waitFor(() => {
        expect(
          screen.queryByText(
            "URL cannot contain spaces. Use letters, numbers, hyphens ('-'), or underscores ('_') instead."
          )
        ).toBeNull();
        expect(container.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(false);
      });
    });

    it("Onboarding WorkspaceCreateStep: re-translates name, organization_size, and manual space URL across en -> zh-CN -> en and clears on fix", async () => {
      await setLanguage("en");
      const { container } = render(
        <TranslationProvider>
          <WorkspaceCreateStep user={mockUser} onComplete={vi.fn()} handleCurrentViewChange={vi.fn()} />
        </TranslationProvider>
      );

      const nameInput = container.querySelector<HTMLInputElement>("#name")!;
      const urlInput = container.querySelector<HTMLInputElement>("#slug")!;
      const form = container.querySelector("form")!;

      // 1. Trigger organization_size required error on submit in English -> zh-CN -> en -> fix
      fireEvent.change(nameInput, { target: { value: "Alpha" } });
      fireEvent.submit(form);
      await waitFor(() => {
        expect(screen.getByText("This field is required")).toBeTruthy();
      });

      await act(async () => {
        await setLanguage("zh-CN");
      });
      expect(screen.getByText("此字段为必填项")).toBeTruthy();
      expect(screen.queryByText("This field is required")).toBeNull();

      await act(async () => {
        await setLanguage("en");
      });
      expect(screen.getByText("This field is required")).toBeTruthy();

      fireEvent.click(screen.getByText("2-10"));
      await waitFor(() => {
        expect(screen.queryByText("This field is required")).toBeNull();
      });

      // 2. Empty name in English -> zh-CN -> en
      fireEvent.change(nameInput, { target: { value: "" } });
      await waitFor(() => {
        expect(screen.getByText("This field is required")).toBeTruthy();
        expect(screen.getByText("Slug is required")).toBeTruthy();
      });
      await act(async () => {
        await setLanguage("zh-CN");
      });
      expect(screen.getByText("此字段为必填项")).toBeTruthy();
      expect(screen.getByText("URL 为必填项")).toBeTruthy();
      expect(screen.queryByText("This field is required")).toBeNull();

      await act(async () => {
        await setLanguage("en");
      });
      expect(screen.getByText("This field is required")).toBeTruthy();

      // 3. Special characters X# -> zh-CN -> en
      fireEvent.change(nameInput, { target: { value: "X#" } });
      await waitFor(() => {
        expect(
          screen.getByText(`Workspace name cannot contain special characters like ${SPECIAL_CHARACTERS}`)
        ).toBeTruthy();
      });
      await act(async () => {
        await setLanguage("zh-CN");
      });
      expect(screen.getByText(`工作区名称不能包含 ${SPECIAL_CHARACTERS} 等特殊字符`)).toBeTruthy();
      await act(async () => {
        await setLanguage("en");
      });

      // 4. Over 80 chars -> zh-CN -> en -> fix
      fireEvent.change(nameInput, { target: { value: "a".repeat(81) } });
      await waitFor(() => {
        expect(screen.getByText("Limit your name to 80 characters.")).toBeTruthy();
      });
      await act(async () => {
        await setLanguage("zh-CN");
      });
      expect(screen.getByText("名称限制在 80 个字符以内。")).toBeTruthy();
      await act(async () => {
        await setLanguage("en");
      });
      fireEvent.change(nameInput, { target: { value: "Alpha" } });
      await waitFor(() => {
        expect(screen.queryByText("Limit your name to 80 characters.")).toBeNull();
      });

      // 5. Manual URL input with spaces ("xx aa") -> disabled submit & clear space error across en -> zh-CN -> en -> fix
      fireEvent.change(urlInput, { target: { value: "xx aa" } });
      await waitFor(() => {
        expect(urlInput.value).toBe("xx-aa");
        expect(
          screen.getByText(
            "URL cannot contain spaces. Use letters, numbers, hyphens ('-'), or underscores ('_') instead."
          )
        ).toBeTruthy();
        expect(container.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);
      });

      await act(async () => {
        await setLanguage("zh-CN");
      });
      expect(screen.getByText("URL 不能包含空格，请仅使用字母、数字、连字符（“-”）或下划线（“_”）。")).toBeTruthy();

      await act(async () => {
        await setLanguage("en");
      });
      fireEvent.change(urlInput, { target: { value: "xxaa" } });
      await waitFor(() => {
        expect(
          screen.queryByText(
            "URL cannot contain spaces. Use letters, numbers, hyphens ('-'), or underscores ('_') instead."
          )
        ).toBeNull();
        expect(container.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(false);
      });
    });
  });
});
