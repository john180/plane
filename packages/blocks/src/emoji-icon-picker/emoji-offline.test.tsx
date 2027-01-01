/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

/* oxlint-disable no-extend-native */

import { useState } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import enData from "emojibase-data/en/data.json";
import enMessages from "emojibase-data/en/messages.json";
import zhData from "emojibase-data/zh/data.json";
import zhMessages from "emojibase-data/zh/messages.json";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TranslationProvider, i18nInstance, setLanguage } from "@plane/i18n";
import { EmojiRoot } from "./emoji/emoji";
import { resolveEmojibaseUrl } from "./emoji/emojibase-url";
import { EmojiPicker } from "./emoji-picker";

const LOCAL_EMOJIBASE_FILES = new Map<string, string>([
  ["en/data.json", JSON.stringify(enData)],
  ["en/messages.json", JSON.stringify(enMessages)],
  ["zh/data.json", JSON.stringify(zhData)],
  ["zh/messages.json", JSON.stringify(zhMessages)],
]);

function measureFrimousseElementHeight(this: Element): number {
  if (this.hasAttribute("frimousse-row-sizer")) return 32;
  if (this.hasAttribute("frimousse-category-header-sizer")) return 28;
  return 240;
}

type RecordedRequest = {
  url: string;
  method: string;
};

function isSameOriginUrl(url: string): boolean {
  return new URL(url, window.location.origin).origin === window.location.origin;
}

function installLocalEmojibaseFetchInterceptor(allowedPrefix = "/emojibase") {
  const requests: RecordedRequest[] = [];
  const normalizedPrefix = allowedPrefix.replace(/\/+$/, "");
  const assetRegex = new RegExp(
    `^${normalizedPrefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/(en|zh)/(data|messages)\\.json$`
  );

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const method = (
      init?.method ?? (typeof input === "object" && "method" in input ? input.method : "GET")
    ).toUpperCase();
    requests.push({ url: rawUrl, method });

    // Strictly reject any external URL (e.g. cdn.jsdelivr.net)
    if (/^https?:\/\//i.test(rawUrl)) {
      const parsed = new URL(rawUrl);
      if (parsed.origin !== window.location.origin) {
        throw new Error(`Unexpected external request during offline emoji test: ${rawUrl}`);
      }
    }

    const pathname = rawUrl.startsWith("http") ? new URL(rawUrl).pathname : (rawUrl.split("?")[0] ?? "");
    const match = assetRegex.exec(pathname);
    if (!match) {
      return new Response("Not Found", { status: 404 });
    }

    const key = `${match[1]}/${match[2]}.json`;
    const body = LOCAL_EMOJIBASE_FILES.get(key);
    if (!body) {
      return new Response("Not Found", { status: 404 });
    }

    const etag = `"local-${key}"`;
    const headers = new Headers({
      "Content-Type": "application/json; charset=utf-8",
      ETag: etag,
    });

    if (method === "HEAD") {
      return new Response(null, { status: 200, headers });
    }

    return new Response(body, { status: 200, headers });
  });

  vi.stubGlobal("fetch", fetchMock);
  return { requests, fetchMock };
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  delete (window as Window & { __reactRouterContext?: { basename?: string } }).__reactRouterContext;
  document.querySelectorAll("base").forEach((el) => el.remove());

  // jsdom does not implement ResizeObserver or Canvas 2D context used by frimousse
  if (typeof globalThis.ResizeObserver === "undefined") {
    vi.stubGlobal(
      "ResizeObserver",
      class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );
  }

  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => {
    return {
      canvas: { width: 2, height: 2 },
      textBaseline: "top",
      font: "",
      fillStyle: "",
      clearRect: () => {},
      fillText: () => {},
      measureText: () => ({ width: 2 }),
      getImageData: () => ({ data: new Uint8ClampedArray(16) }),
    } as unknown as CanvasRenderingContext2D;
  });

  Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
    configurable: true,
    get: measureFrimousseElementHeight,
  });
  Object.defineProperty(Element.prototype, "clientHeight", {
    configurable: true,
    get: measureFrimousseElementHeight,
  });
});

afterEach(async () => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete (window as Window & { __reactRouterContext?: { basename?: string } }).__reactRouterContext;
  document.querySelectorAll("base").forEach((el) => el.remove());
  await act(async () => {
    await setLanguage("en");
  });
});

describe("resolveEmojibaseUrl", () => {
  it("resolves default root path, explicit override, React Router basename, and <base href>", () => {
    expect(resolveEmojibaseUrl()).toBe("/emojibase");
    expect(resolveEmojibaseUrl("/custom/emojibase/")).toBe("/custom/emojibase");

    (window as Window & { __reactRouterContext?: { basename?: string } }).__reactRouterContext = {
      basename: "/plane/",
    };
    expect(resolveEmojibaseUrl()).toBe("/plane/emojibase");

    // Explicit override takes precedence over basename
    expect(resolveEmojibaseUrl("/override/assets/")).toBe("/override/assets");

    delete (window as Window & { __reactRouterContext?: { basename?: string } }).__reactRouterContext;
    const base = document.createElement("base");
    base.setAttribute("href", "/subpath/");
    document.head.appendChild(base);
    expect(resolveEmojibaseUrl()).toBe("/subpath/emojibase");
  });
});

function ControlledEmojiRoot({ onChange, emojibaseUrl }: { onChange: (emoji: string) => void; emojibaseUrl?: string }) {
  const [searchQuery, setSearchQuery] = useState("");
  return (
    <EmojiRoot
      onChange={onChange}
      searchQuery={searchQuery}
      onSearchQueryChange={setSearchQuery}
      emojibaseUrl={emojibaseUrl}
    />
  );
}

describe("EmojiRoot offline self-hosted emojibase-data", () => {
  it("loads English categories and search offline via local /emojibase/en/* with zero external requests", async () => {
    const { requests } = installLocalEmojibaseFetchInterceptor("/emojibase");
    const onChange = vi.fn();

    render(
      <TranslationProvider>
        <ControlledEmojiRoot onChange={onChange} />
      </TranslationProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Smileys & emotion/i)).toBeDefined();
    });

    expect(requests.length).toBeGreaterThan(0);
    expect(requests.every((r) => r.url.startsWith("/emojibase/en/"))).toBe(true);
    expect(requests.every((r) => isSameOriginUrl(r.url))).toBe(true);

    const searchInput = screen.getByRole("searchbox");
    fireEvent.change(searchInput, { target: { value: "rocket" } });

    const rocketButton = await waitFor(() => screen.getByRole("gridcell", { name: /^rocket$/i }), { timeout: 5000 });
    expect(rocketButton.textContent).toBe("🚀");
    fireEvent.click(rocketButton);
    expect(onChange).toHaveBeenCalledWith("🚀");
  });

  it("loads Chinese categories and Chinese search offline via local /emojibase/zh/* while keeping app locale zh-CN", async () => {
    const { requests } = installLocalEmojibaseFetchInterceptor("/emojibase");
    const onChange = vi.fn();

    await act(async () => {
      await setLanguage("zh-CN");
    });

    render(
      <TranslationProvider>
        <ControlledEmojiRoot onChange={onChange} />
      </TranslationProvider>
    );

    expect(i18nInstance.language).toBe("zh-CN");

    await waitFor(() => {
      expect(screen.getByText("笑脸")).toBeDefined();
    });

    expect(requests.length).toBeGreaterThan(0);
    expect(requests.every((r) => r.url.startsWith("/emojibase/zh/"))).toBe(true);
    expect(requests.every((r) => isSameOriginUrl(r.url))).toBe(true);

    const searchInput = screen.getByRole("searchbox");
    fireEvent.change(searchInput, { target: { value: "火箭" } });

    const rocketButton = await waitFor(() => screen.getByRole("gridcell", { name: "火箭" }), { timeout: 5000 });
    expect(rocketButton.textContent).toBe("🚀");
    fireEvent.click(rocketButton);
    expect(onChange).toHaveBeenCalledWith("🚀");
  });

  it("switches live between en and zh-CN using only local self-hosted resources and supports Chinese search after switching", async () => {
    const { requests } = installLocalEmojibaseFetchInterceptor("/emojibase");
    const onChange = vi.fn();

    render(
      <TranslationProvider>
        <ControlledEmojiRoot onChange={onChange} />
      </TranslationProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Smileys & emotion/i)).toBeDefined();
    });

    await act(async () => {
      await setLanguage("zh-CN");
    });

    expect(i18nInstance.language).toBe("zh-CN");

    await waitFor(() => {
      expect(screen.getByText("笑脸")).toBeDefined();
    });

    const searchInput = screen.getByRole("searchbox");
    fireEvent.change(searchInput, { target: { value: "火箭" } });

    const rocketButton = await waitFor(() => screen.getByRole("gridcell", { name: "火箭" }), { timeout: 5000 });
    expect(rocketButton.textContent).toBe("🚀");
    fireEvent.click(rocketButton);
    expect(onChange).toHaveBeenCalledWith("🚀");

    // Switch back to English and verify categories update without any external fetch
    fireEvent.change(searchInput, { target: { value: "" } });
    await act(async () => {
      await setLanguage("en");
    });

    await waitFor(() => {
      expect(screen.getByText(/Smileys & emotion/i)).toBeDefined();
    });

    expect(requests.every((r) => r.url.startsWith("/emojibase/en/") || r.url.startsWith("/emojibase/zh/"))).toBe(true);
    expect(requests.every((r) => isSameOriginUrl(r.url))).toBe(true);
  });

  it("supports non-root base paths via EmojiPicker and preserves icon tab switching", async () => {
    const { requests } = installLocalEmojibaseFetchInterceptor("/plane/emojibase");
    const onChange = vi.fn();

    await act(async () => {
      await setLanguage("zh-CN");
    });

    (window as Window & { __reactRouterContext?: { basename?: string } }).__reactRouterContext = {
      basename: "/plane",
    };

    render(
      <TranslationProvider>
        <EmojiPicker isOpen handleToggle={vi.fn()} onChange={onChange} label={<span>选择图标</span>} />
      </TranslationProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("笑脸")).toBeDefined();
    });

    expect(requests.length).toBeGreaterThan(0);
    expect(requests.every((r) => r.url.startsWith("/plane/emojibase/zh/"))).toBe(true);
    expect(requests.every((r) => isSameOriginUrl(r.url))).toBe(true);

    // Verify icon tab switching remains intact
    const iconsTab = screen.getByRole("tab", { name: "图标" });
    fireEvent.click(iconsTab);
    await waitFor(() => {
      expect(iconsTab.getAttribute("aria-selected")).toBe("true");
    });

    // Switch back to emoji tab and verify search + selection callback format
    const emojisTab = screen.getByRole("tab", { name: "表情" });
    fireEvent.click(emojisTab);
    const searchInput = await waitFor(() => screen.getByRole("searchbox"));
    fireEvent.change(searchInput, { target: { value: "火箭" } });
    const rocketButton = await waitFor(() => screen.getByRole("gridcell", { name: "火箭" }), { timeout: 5000 });
    expect(rocketButton.textContent).toBe("🚀");
    fireEvent.click(rocketButton);
    expect(onChange).toHaveBeenCalledWith({
      type: "emoji",
      value: "128640",
    });
  });
});
