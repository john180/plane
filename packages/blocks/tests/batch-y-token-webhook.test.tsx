/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { Dialog, DialogContent } from "@makeplane/propel/components/dialog";
import { initPromise, setLanguage, TranslationProvider } from "@plane/i18n";
import type { IApiToken, IWebhook, IWorkspace } from "@plane/types";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockCopyTextToClipboard,
  mockCsvDownload,
  mockSetToast,
  mockRegenerateSecretKey,
  mockUseParams,
  mockUseWebhook,
  mockUseWorkspace,
} = vi.hoisted(() => ({
  mockCopyTextToClipboard: vi.fn<(value: string) => Promise<void>>(),
  mockCsvDownload: vi.fn(),
  mockSetToast: vi.fn(),
  mockRegenerateSecretKey: vi.fn(),
  mockUseParams: vi.fn<() => { workspaceSlug?: string; webhookId?: string }>(),
  mockUseWebhook: vi.fn(),
  mockUseWorkspace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => mockUseParams(),
}));

vi.mock("@plane/blocks/toast", () => ({
  setToast: (...args: unknown[]) => mockSetToast(...args),
}));

vi.mock("@plane/utils", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@plane/utils")>();
  return {
    ...actual,
    copyTextToClipboard: (value: string) => mockCopyTextToClipboard(value),
    csvDownload: (...args: unknown[]) => mockCsvDownload(...args),
  };
});

vi.mock("@/hooks/use-platform-os", () => ({
  usePlatformOS: () => ({ isMobile: false }),
}));

vi.mock("@/hooks/store/use-webhook", () => ({
  useWebhook: () => mockUseWebhook(),
}));

vi.mock("@/hooks/store/use-workspace", () => ({
  useWorkspace: () => mockUseWorkspace(),
}));

import { GeneratedTokenDetails } from "../../../apps/web/components/api-token/modal/generated-token-details";
import { CreateWebhookModal, GeneratedHookDetails, WebhookSecretKey } from "../../../apps/web/components/web-hooks";

const MOCK_API_TOKEN = {
  id: "mock-token-id",
  label: "CI Mock Token",
  description: "Placeholder token for UI copy tests",
  token: "mock-token-placeholder",
  expired_at: null,
} as unknown as IApiToken;

const MOCK_WEBHOOK = {
  id: "mock-webhook-id",
  url: "https://example.invalid/mock-webhook",
  is_active: true,
  project: true,
  cycle: false,
  module: false,
  issue: true,
  issue_comment: false,
} as unknown as IWebhook;

const MOCK_WORKSPACE = {
  id: "mock-workspace-id",
  name: "Mock Workspace",
  slug: "mock-workspace",
} as unknown as IWorkspace;

describe("Batch Y real component rendering for API token and webhook secret key copy", () => {
  beforeAll(async () => {
    await initPromise;
  });

  beforeEach(() => {
    mockCopyTextToClipboard.mockReset();
    mockCopyTextToClipboard.mockResolvedValue(undefined);
    mockCsvDownload.mockReset();
    mockSetToast.mockReset();
    mockRegenerateSecretKey.mockReset();
    mockRegenerateSecretKey.mockResolvedValue(undefined);
    mockUseParams.mockReturnValue({ workspaceSlug: "mock-workspace", webhookId: undefined });
    mockUseWebhook.mockReturnValue({
      currentWebhook: MOCK_WEBHOOK,
      regenerateSecretKey: mockRegenerateSecretKey,
      webhookSecretKey: "mock-webhook-secret-placeholder",
    });
    mockUseWorkspace.mockReturnValue({
      currentWorkspace: MOCK_WORKSPACE,
    });
  });

  afterEach(async () => {
    await setLanguage("en");
  });

  it("renders GeneratedTokenDetails in en and zh-CN with accurate API token copy and mocked clipboard toast", async () => {
    await setLanguage("zh-CN");
    const user = userEvent.setup();
    const handleClose = vi.fn();

    render(
      <TranslationProvider>
        <Dialog open>
          <DialogContent size="md">
            <GeneratedTokenDetails handleClose={handleClose} tokenDetails={MOCK_API_TOKEN} />
          </DialogContent>
        </Dialog>
      </TranslationProvider>
    );

    expect(screen.getByText("API 令牌已创建")).toBeDefined();
    expect(
      screen.getByText(
        "请复制并妥善保存此 API 令牌用于接口鉴权。关闭此弹窗后将无法再次查看该令牌，系统已尝试为您下载包含该令牌的 CSV 备份文件。"
      )
    ).toBeDefined();
    expect(document.body.textContent).not.toContain("Plane Pages");
    expect(document.body.textContent).not.toContain("文件已下载");

    const zhCopyButton = screen.getByRole("button", { name: "复制 API 令牌" });
    await user.click(zhCopyButton);

    await waitFor(() => {
      expect(mockCopyTextToClipboard).toHaveBeenCalledWith("mock-token-placeholder");
      expect(mockSetToast).toHaveBeenCalledWith({
        type: "success",
        title: "成功！",
        message: "API 令牌已复制到剪贴板。",
      });
    });
    expect(mockCsvDownload).not.toHaveBeenCalled();

    await act(async () => {
      await setLanguage("en");
    });

    expect(screen.getByText("API token created")).toBeDefined();
    expect(
      screen.getByText(
        "Copy and store this API token securely for API authentication. You won't be able to view it again after closing this dialog. A CSV backup download has also been triggered."
      )
    ).toBeDefined();
    expect(screen.getByRole("button", { name: "Copy API token" })).toBeDefined();
  });

  it("renders GeneratedHookDetails and WebhookSecretKey with distinct webhook signing copy, visibility toggle, and mocked clipboard toast", async () => {
    await setLanguage("zh-CN");
    const user = userEvent.setup();
    const handleClose = vi.fn();

    render(
      <TranslationProvider>
        <Dialog open>
          <DialogContent size="md">
            <GeneratedHookDetails handleClose={handleClose} webhookDetails={MOCK_WEBHOOK} />
          </DialogContent>
        </Dialog>
      </TranslationProvider>
    );

    expect(screen.getByText("Webhook 密钥已创建")).toBeDefined();
    expect(
      screen.getByText(
        "请复制并妥善保存此 Webhook 密钥用于校验 Webhook 负载签名。关闭此弹窗后将无法再次查看该密钥，系统已尝试为您下载包含该密钥的 CSV 备份文件。"
      )
    ).toBeDefined();
    expect(screen.getByText("使用此密钥对 Webhook 负载进行签名和校验。")).toBeDefined();
    expect(document.body.textContent).not.toContain("Plane Pages");
    expect(document.body.textContent).not.toContain("登录 webhook 负载");

    const secretInput = screen.getByLabelText("Webhook 密钥") as HTMLInputElement;
    expect(secretInput.type).toBe("password");

    const viewButton = screen.getByRole("button", { name: "查看 Webhook 密钥" });
    await user.click(viewButton);
    expect(secretInput.type).toBe("text");
    expect(screen.getByRole("button", { name: "隐藏 Webhook 密钥" }).getAttribute("aria-pressed")).toBe("true");

    const copyButton = screen.getByRole("button", { name: "复制 Webhook 密钥" });
    await user.click(copyButton);

    await waitFor(() => {
      expect(mockCopyTextToClipboard).toHaveBeenCalledWith("mock-webhook-secret-placeholder");
      expect(mockSetToast).toHaveBeenCalledWith({
        type: "success",
        title: "成功",
        message: "Webhook 密钥已复制到剪贴板。",
      });
    });

    mockCopyTextToClipboard.mockRejectedValueOnce(new Error("clipboard blocked"));
    await user.click(copyButton);

    await waitFor(() => {
      expect(mockSetToast).toHaveBeenCalledWith({
        type: "error",
        title: "错误！",
        message: "无法复制 Webhook 密钥。",
      });
    });

    await act(async () => {
      await setLanguage("en");
    });

    expect(screen.getByText("Webhook secret key created")).toBeDefined();
    expect(screen.getByText("Use this secret key to sign and verify webhook payloads.")).toBeDefined();
    expect(screen.getByRole("button", { name: "Copy webhook secret key" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Regenerate webhook secret key" })).toBeDefined();
  });

  it("renders CreateWebhookModal creation flow with mocked webhook creation and mocked CSV download", async () => {
    mockUseWebhook.mockReturnValue({
      currentWebhook: null,
      regenerateSecretKey: mockRegenerateSecretKey,
      webhookSecretKey: null,
    });
    await setLanguage("zh-CN");
    const user = userEvent.setup();
    const createWebhook = vi.fn().mockResolvedValue({
      webHook: MOCK_WEBHOOK,
      secretKey: "mock-webhook-secret-placeholder",
    });

    render(
      <TranslationProvider>
        <CreateWebhookModal
          currentWorkspace={MOCK_WORKSPACE}
          isOpen
          clearSecretKey={vi.fn()}
          createWebhook={createWebhook}
          onClose={vi.fn()}
        />
      </TranslationProvider>
    );

    const urlInput = screen.getByPlaceholderText("https://example.com/post");
    await user.type(urlInput, "https://example.invalid/mock-webhook");
    await user.click(screen.getByRole("button", { name: "创建" }));

    await waitFor(() => {
      expect(createWebhook).toHaveBeenCalledWith("mock-workspace", {
        url: "https://example.invalid/mock-webhook",
        project: true,
        cycle: true,
        module: true,
        issue: true,
        issue_comment: true,
      });
      expect(mockCsvDownload).toHaveBeenCalledTimes(1);
    });

    expect(await screen.findByText("Webhook 密钥已创建")).toBeDefined();
    expect(screen.getByRole("dialog", { name: "Webhook 密钥已创建" })).toBeDefined();
  });

  it("shows localized WebhookSecretKey heading on detail route when webhookId param is present", async () => {
    mockUseParams.mockReturnValue({ workspaceSlug: "mock-workspace", webhookId: "mock-webhook-id" });
    await setLanguage("zh-CN");

    render(
      <TranslationProvider>
        <WebhookSecretKey data={MOCK_WEBHOOK} />
      </TranslationProvider>
    );

    expect(screen.getByText("Webhook 密钥")).toBeDefined();
    expect(screen.getByText("使用此密钥对 Webhook 负载进行签名和校验。")).toBeDefined();
  });
});
