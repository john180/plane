/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

/* oxlint-disable no-extend-native */

import { useState } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import enData from "emojibase-data/en/data.json";
import enMessages from "emojibase-data/en/messages.json";
import zhData from "emojibase-data/zh/data.json";
import zhMessages from "emojibase-data/zh/messages.json";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TranslationProvider, i18nInstance, setLanguage } from "@plane/i18n";
import { EmojiRoot } from "./emoji/emoji";
import { resolveEmojibaseUrl, resolveEmojibaseUrlFromSources } from "./emoji/emojibase-url";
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

function stripTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47) {
    end -= 1;
  }
  return end === value.length ? value : value.slice(0, end);
}

function resolveFetchUrl(url: string): URL {
  return new URL(url, document.baseURI);
}

function expectStrictLocalEmojiRequests(
  requests: RecordedRequest[],
  expectedPathnames: readonly string[],
  expectedOrigin = window.location.origin
) {
  expect(requests.length).toBeGreaterThan(0);
  const allowedPathnames = new Set(expectedPathnames);
  const observedPathnames = new Set<string>();

  for (const request of requests) {
    const parsed = resolveFetchUrl(request.url);
    expect(parsed.origin).toBe(expectedOrigin);
    expect(allowedPathnames.has(parsed.pathname)).toBe(true);
    observedPathnames.add(parsed.pathname);
  }

  for (const expectedPath of expectedPathnames) {
    expect(observedPathnames.has(expectedPath)).toBe(true);
  }
}

function installLocalEmojibaseFetchInterceptor(allowedPrefix = "/emojibase") {
  const requests: RecordedRequest[] = [];
  const normalizedPrefix = stripTrailingSlashes(allowedPrefix);
  const assetRegex = new RegExp(
    `^${normalizedPrefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/(en|zh)/(data|messages)\\.json$`
  );

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const method = (
      init?.method ?? (typeof input === "object" && "method" in input ? input.method : "GET")
    ).toUpperCase();
    requests.push({ url: rawUrl, method });

    // Resolve against document.baseURI just like browsers do, so an external <base href>
    // combined with a root-relative path is caught as a cross-origin leak.
    const resolved = resolveFetchUrl(rawUrl);
    if (resolved.origin !== window.location.origin) {
      throw new Error(`Unexpected external request during offline emoji test: ${rawUrl} -> ${resolved.href}`);
    }

    const match = assetRegex.exec(resolved.pathname);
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
  vi.unstubAllEnvs();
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
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  delete (window as Window & { __reactRouterContext?: { basename?: string } }).__reactRouterContext;
  document.querySelectorAll("base").forEach((el) => el.remove());
  await act(async () => {
    await setLanguage("en");
  });
});

describe("resolveEmojibaseUrl", () => {
  it("resolves same-origin root, React Router basename, <base href>, and Vite BASE_URL", () => {
    const origin = window.location.origin;

    expect(resolveEmojibaseUrl()).toBe(`${origin}/emojibase`);

    (window as Window & { __reactRouterContext?: { basename?: string } }).__reactRouterContext = {
      basename: "/spaces/",
    };
    expect(resolveEmojibaseUrl()).toBe(`${origin}/spaces/emojibase`);

    (window as Window & { __reactRouterContext?: { basename?: string } }).__reactRouterContext = {
      basename: `${origin}/plane/`,
    };
    expect(resolveEmojibaseUrl()).toBe(`${origin}/plane/emojibase`);

    delete (window as Window & { __reactRouterContext?: { basename?: string } }).__reactRouterContext;
    const base = document.createElement("base");
    base.setAttribute("href", "/subpath/");
    document.head.appendChild(base);
    expect(resolveEmojibaseUrl()).toBe(`${origin}/subpath/emojibase`);

    base.remove();
    expect(resolveEmojibaseUrlFromSources({ pageOrigin: origin, viteBaseUrl: "/spaces/" })).toBe(
      `${origin}/spaces/emojibase`
    );
    expect(resolveEmojibaseUrlFromSources({ pageOrigin: origin, viteBaseUrl: `${origin}/spaces/` })).toBe(
      `${origin}/spaces/emojibase`
    );
    expect(resolveEmojibaseUrlFromSources({ pageOrigin: undefined, viteBaseUrl: "/spaces/" })).toBe(
      "/spaces/emojibase"
    );
    expect(resolveEmojibaseUrlFromSources({ pageOrigin: origin, routerBasename: `/spaces${"/".repeat(2000)}` })).toBe(
      `${origin}/spaces/emojibase`
    );
    expect(
      resolveEmojibaseUrlFromSources({ pageOrigin: origin, documentBaseHref: `/subpath/${"/".repeat(2000)}` })
    ).toBe(`${origin}/subpath/${"/".repeat(2000)}emojibase`);
  });

  it("rejects cross-origin <base href>, Vite absolute/protocol-relative URLs, and router basenames and anchors to page origin", () => {
    const origin = window.location.origin;

    // External <base href>: must NOT return bare "/emojibase" (which would resolve to external.example)
    const externalBase = document.createElement("base");
    externalBase.setAttribute("href", "https://external.example/subpath/");
    document.head.appendChild(externalBase);
    const resolvedWithExternalBase = resolveEmojibaseUrl();
    expect(resolvedWithExternalBase).toBe(`${origin}/emojibase`);
    expect(new URL(`${resolvedWithExternalBase}/en/data.json`, document.baseURI).origin).toBe(origin);

    // Protocol-relative <base href>
    externalBase.setAttribute("href", "//external.example/subpath/");
    const resolvedWithProtocolRelativeBase = resolveEmojibaseUrl();
    expect(resolvedWithProtocolRelativeBase).toBe(`${origin}/emojibase`);
    expect(new URL(`${resolvedWithProtocolRelativeBase}/en/data.json`, document.baseURI).origin).toBe(origin);

    // External Vite BASE_URL (absolute and protocol-relative)
    externalBase.remove();
    expect(
      resolveEmojibaseUrlFromSources({ pageOrigin: origin, viteBaseUrl: "https://cdn.external.example/assets/" })
    ).toBe(`${origin}/emojibase`);
    expect(resolveEmojibaseUrlFromSources({ pageOrigin: origin, viteBaseUrl: "//cdn.external.example/assets/" })).toBe(
      `${origin}/emojibase`
    );

    // External router basename falls back to valid same-origin Vite BASE_URL (/spaces/) or root
    expect(
      resolveEmojibaseUrlFromSources({
        pageOrigin: origin,
        routerBasename: "https://external.example/evil",
        viteBaseUrl: "/spaces/",
      })
    ).toBe(`${origin}/spaces/emojibase`);

    expect(
      resolveEmojibaseUrlFromSources({
        pageOrigin: origin,
        routerBasename: "//external.example/evil",
        viteBaseUrl: "/spaces/",
      })
    ).toBe(`${origin}/spaces/emojibase`);

    // Live window.__reactRouterContext.basename with external host safely falls back to page origin root
    (window as Window & { __reactRouterContext?: { basename?: string } }).__reactRouterContext = {
      basename: "//external.example/evil",
    };
    expect(resolveEmojibaseUrl()).toBe(`${origin}/emojibase`);

    // SSR (no pageOrigin) rejects absolute and protocol-relative URLs
    expect(
      resolveEmojibaseUrlFromSources({
        pageOrigin: undefined,
        routerBasename: "https://external.example/evil",
        documentBaseHref: "//external.example/subpath/",
        viteBaseUrl: "https://cdn.external.example/assets/",
      })
    ).toBe("/emojibase");
  });
});

function ControlledEmojiRoot({ onChange }: { onChange: (emoji: string) => void }) {
  const [searchQuery, setSearchQuery] = useState("");
  return <EmojiRoot onChange={onChange} searchQuery={searchQuery} onSearchQueryChange={setSearchQuery} />;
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

    expectStrictLocalEmojiRequests(requests, ["/emojibase/en/data.json", "/emojibase/en/messages.json"]);

    const searchInput = screen.getByRole("searchbox");
    fireEvent.change(searchInput, { target: { value: "rocket" } });

    const rocketButton = await waitFor(() => screen.getByRole("gridcell", { name: /^rocket$/i }), { timeout: 5000 });
    expect(rocketButton.textContent).toBe("🚀");
    fireEvent.click(rocketButton);
    expect(onChange).toHaveBeenCalledWith("🚀");
  });

  it("stays strictly same-origin even when document has an external <base href>", async () => {
    const externalBase = document.createElement("base");
    externalBase.setAttribute("href", "https://external.example/injected/");
    document.head.appendChild(externalBase);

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

    await waitFor(() => {
      expect(screen.getByText("笑脸")).toBeDefined();
    });

    expectStrictLocalEmojiRequests(requests, ["/emojibase/zh/data.json", "/emojibase/zh/messages.json"]);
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

    expectStrictLocalEmojiRequests(requests, ["/emojibase/zh/data.json", "/emojibase/zh/messages.json"]);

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

    expectStrictLocalEmojiRequests(requests, [
      "/emojibase/en/data.json",
      "/emojibase/en/messages.json",
      "/emojibase/zh/data.json",
      "/emojibase/zh/messages.json",
    ]);
  });

  it("supports non-root base paths via EmojiPicker and preserves icon tab switching", async () => {
    const { requests } = installLocalEmojibaseFetchInterceptor("/spaces/emojibase");
    const onChange = vi.fn();

    await act(async () => {
      await setLanguage("zh-CN");
    });

    (window as Window & { __reactRouterContext?: { basename?: string } }).__reactRouterContext = {
      basename: "/spaces",
    };

    render(
      <TranslationProvider>
        <EmojiPicker isOpen handleToggle={vi.fn()} onChange={onChange} label={<span>选择图标</span>} />
      </TranslationProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("笑脸")).toBeDefined();
    });

    expectStrictLocalEmojiRequests(requests, ["/spaces/emojibase/zh/data.json", "/spaces/emojibase/zh/messages.json"]);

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

  it("localizes SkinToneSelector aria-label across zh-CN -> en -> zh-CN while preserving next tone, current value, keyboard activation, and zero external requests", async () => {
    const user = userEvent.setup();
    const { requests } = installLocalEmojibaseFetchInterceptor("/emojibase");
    const onChange = vi.fn();

    await act(async () => {
      await setLanguage("zh-CN");
    });

    const { container } = render(
      <TranslationProvider>
        <ControlledEmojiRoot onChange={onChange} />
      </TranslationProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("笑脸")).toBeDefined();
    });

    const skinToneButton = container.querySelector<HTMLButtonElement>('[data-slot="emoji-picker-skin-tone-selector"]');
    expect(skinToneButton).not.toBeNull();
    if (!skinToneButton) return;

    // Initial state in zh-CN: localized label + frimousse-appended next skin tone, no aria-valuetext
    await waitFor(() => {
      expect(skinToneButton.getAttribute("aria-label")).toBe("切换肤色 (浅肤色)");
    });
    expect(skinToneButton.getAttribute("aria-valuetext")).toBeNull();
    expect(skinToneButton.getAttribute("aria-live")).toBe("polite");
    expect(skinToneButton.getAttribute("type")).toBe("button");
    expect(skinToneButton.textContent).toBe("✋");

    // Click switches to light skin tone: current value + next skin tone updated in Chinese
    await user.click(skinToneButton);
    await waitFor(() => {
      expect(skinToneButton.getAttribute("aria-label")).toBe("切换肤色 (中光肤色)");
      expect(skinToneButton.getAttribute("aria-valuetext")).toBe("浅肤色");
    });
    expect(skinToneButton.textContent).toBe("✋🏻");

    // Keyboard activation (Enter) switches to medium-light skin tone
    skinToneButton.focus();
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(skinToneButton.getAttribute("aria-label")).toBe("切换肤色 (中等肤色)");
      expect(skinToneButton.getAttribute("aria-valuetext")).toBe("中光肤色");
    });
    expect(skinToneButton.textContent).toBe("✋🏼");

    // Switch live from zh-CN to en: label and aria-valuetext update to English while keeping current skin tone
    await act(async () => {
      await setLanguage("en");
    });

    await waitFor(() => {
      expect(skinToneButton.getAttribute("aria-label")).toBe("Change skin tone (Medium skin tone)");
      expect(skinToneButton.getAttribute("aria-valuetext")).toBe("Medium-light skin tone");
    });
    expect(skinToneButton.textContent).toBe("✋🏼");

    // Keyboard activation (Space) in English advances to medium skin tone
    skinToneButton.focus();
    await user.keyboard(" ");
    await waitFor(() => {
      expect(skinToneButton.getAttribute("aria-label")).toBe("Change skin tone (Medium-dark skin tone)");
      expect(skinToneButton.getAttribute("aria-valuetext")).toBe("Medium skin tone");
    });
    expect(skinToneButton.textContent).toBe("✋🏽");

    // Switch live back from en to zh-CN: label and aria-valuetext update back to Chinese while keeping current skin tone
    await act(async () => {
      await setLanguage("zh-CN");
    });

    await waitFor(() => {
      expect(skinToneButton.getAttribute("aria-label")).toBe("切换肤色 (中深色肤色)");
      expect(skinToneButton.getAttribute("aria-valuetext")).toBe("中等肤色");
    });
    expect(skinToneButton.textContent).toBe("✋🏽");

    // Cycle through medium-dark -> dark (next is none, so no parenthetical suffix) -> none
    await user.click(skinToneButton);
    await waitFor(() => {
      expect(skinToneButton.getAttribute("aria-label")).toBe("切换肤色 (深色肤色)");
      expect(skinToneButton.getAttribute("aria-valuetext")).toBe("中深色肤色");
    });

    await user.click(skinToneButton);
    await waitFor(() => {
      expect(skinToneButton.getAttribute("aria-label")).toBe("切换肤色");
      expect(skinToneButton.getAttribute("aria-valuetext")).toBe("深色肤色");
    });

    await user.click(skinToneButton);
    await waitFor(() => {
      expect(skinToneButton.getAttribute("aria-label")).toBe("切换肤色 (浅肤色)");
      expect(skinToneButton.getAttribute("aria-valuetext")).toBeNull();
    });
    expect(skinToneButton.textContent).toBe("✋");

    expectStrictLocalEmojiRequests(requests, [
      "/emojibase/zh/data.json",
      "/emojibase/zh/messages.json",
      "/emojibase/en/data.json",
      "/emojibase/en/messages.json",
    ]);
  });
});
