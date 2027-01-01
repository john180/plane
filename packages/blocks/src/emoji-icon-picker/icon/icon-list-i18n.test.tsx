/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { i18nInstance, initPromise, setLanguage, TranslationProvider } from "@plane/i18n";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import enIconPicker from "../../../../i18n/src/locales/en/icon-picker.json";
import zhCnIconPicker from "../../../../i18n/src/locales/zh-CN/icon-picker.json";
import { LUCIDE_ICONS_LIST } from "../lucide-icons";
import { MATERIAL_ICONS_LIST } from "../material-icons";
import { getLucideIconLabelKey, getMaterialIconLabelKey, matchesIconQuery } from "./icon-i18n";
import { LucideIconsList } from "./lucide-root";
import { MaterialIconList } from "./material-root";

const mockUseFontFaceObserver = vi.fn<() => boolean>(() => true);

vi.mock("use-font-face-observer", () => ({
  default: () => mockUseFontFaceObserver(),
}));

describe("emoji-icon-picker icon lists bilingual localization (Batch X)", () => {
  beforeAll(async () => {
    await initPromise;
  });

  beforeEach(() => {
    mockUseFontFaceObserver.mockReturnValue(true);
  });

  afterEach(async () => {
    await setLanguage("en");
  });

  describe("full icon mapping completeness", () => {
    it("maps all 157 Lucide icons and 200 Material icons with 1:1 en and zh-CN coverage", async () => {
      expect(LUCIDE_ICONS_LIST).toHaveLength(157);
      expect(MATERIAL_ICONS_LIST).toHaveLength(200);

      const lucideNames = LUCIDE_ICONS_LIST.map((icon) => icon.name);
      const materialNames = MATERIAL_ICONS_LIST.map((icon) => icon.name);

      expect(Object.keys(enIconPicker.icon_picker.lucide).toSorted()).toEqual([...lucideNames].toSorted());
      expect(Object.keys(zhCnIconPicker.icon_picker.lucide).toSorted()).toEqual([...lucideNames].toSorted());
      expect(Object.keys(enIconPicker.icon_picker.material).toSorted()).toEqual([...materialNames].toSorted());
      expect(Object.keys(zhCnIconPicker.icon_picker.material).toSorted()).toEqual([...materialNames].toSorted());

      const assertAllIconsResolved = async (locale: "en" | "zh-CN") => {
        await setLanguage(locale);
        for (const icon of LUCIDE_ICONS_LIST) {
          const key = getLucideIconLabelKey(icon.name);
          const translated = i18nInstance.t(key);
          expect(translated.trim().length, `${locale} ${key} should be non-empty`).toBeGreaterThan(0);
          expect(translated, `${locale} ${key} should resolve instead of returning raw key`).not.toBe(key);
        }
        for (const icon of MATERIAL_ICONS_LIST) {
          const key = getMaterialIconLabelKey(icon.name);
          const translated = i18nInstance.t(key);
          expect(translated.trim().length, `${locale} ${key} should be non-empty`).toBeGreaterThan(0);
          expect(translated, `${locale} ${key} should resolve instead of returning raw key`).not.toBe(key);
        }
      };

      await assertAllIconsResolved("en");
      await assertAllIconsResolved("zh-CN");
    });

    it("matchesIconQuery handles empty, Chinese semantic, raw identifier, and word-separated queries", () => {
      expect(matchesIconQuery("AlertCircle", "警告圆圈", "")).toBe(true);
      expect(matchesIconQuery("AlertCircle", "警告圆圈", "   ")).toBe(true);
      expect(matchesIconQuery("AlertCircle", "警告圆圈", "警告")).toBe(true);
      expect(matchesIconQuery("AlertCircle", "警告圆圈", "AlertCircle")).toBe(true);
      expect(matchesIconQuery("AlertCircle", "警告圆圈", "alert circle")).toBe(true);
      expect(matchesIconQuery("view_kanban", "看板视图", "看板")).toBe(true);
      expect(matchesIconQuery("view_kanban", "看板视图", "view_kanban")).toBe(true);
      expect(matchesIconQuery("view_kanban", "看板视图", "view kanban")).toBe(true);
      expect(matchesIconQuery("view_kanban", "看板视图", "不存在")).toBe(false);
      expect(matchesIconQuery("Home", "首页", "主页", "主页")).toBe(true);
      expect(matchesIconQuery("Eye", "查看", "可见", "可见, 眼睛")).toBe(true);
      expect(matchesIconQuery("Eye", "查看", "见眼", "可见, 眼睛")).toBe(false);
    });
  });

  describe("LucideIconsList", () => {
    it("renders all 157 icons in original order with localized accessible names and hidden decorative SVGs", async () => {
      await setLanguage("zh-CN");
      const { container } = render(
        <TranslationProvider>
          <LucideIconsList query="" activeColor="#6d7b8a" onChange={vi.fn()} />
        </TranslationProvider>
      );

      const buttons = screen.getAllByRole("button");
      expect(buttons).toHaveLength(157);
      expect(buttons[0].getAttribute("aria-label")).toBe("活动");
      expect(buttons[buttons.length - 1].getAttribute("aria-label")).toBe("团队成员");

      const svgs = container.querySelectorAll("svg");
      expect(svgs).toHaveLength(157);
      for (const svg of svgs) {
        expect(svg.getAttribute("aria-hidden")).toBe("true");
      }
    });

    it("supports Chinese semantic search, raw English search, live language switching, and preserves original onChange payload", async () => {
      await setLanguage("zh-CN");
      const onChange = vi.fn();

      const { rerender } = render(
        <TranslationProvider>
          <LucideIconsList query="史诗" activeColor="#ff5500" onChange={onChange} />
        </TranslationProvider>
      );

      const epicButton = screen.getByRole("button", { name: "史诗" });
      expect(screen.getAllByRole("button")).toHaveLength(1);

      const user = userEvent.setup();
      await user.click(epicButton);
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith({ name: "Epic", color: "#ff5500" });

      // Raw English identifier search still works under zh-CN
      rerender(
        <TranslationProvider>
          <LucideIconsList query="AlertCircle" activeColor="#ff5500" onChange={onChange} />
        </TranslationProvider>
      );
      expect(screen.getByRole("button", { name: "警告圆圈" })).toBeTruthy();

      // Switching language to en refreshes aria-label immediately
      await act(async () => {
        await setLanguage("en");
      });
      expect(screen.getByRole("button", { name: "Alert circle" })).toBeTruthy();
      expect(screen.queryByRole("button", { name: "警告圆圈" })).toBeNull();

      // English display-name search works under en
      rerender(
        <TranslationProvider>
          <LucideIconsList query="open book" activeColor="#ff5500" onChange={onChange} />
        </TranslationProvider>
      );
      expect(screen.getByRole("button", { name: "Open book" })).toBeTruthy();

      // Switching back to zh-CN updates aria-label immediately
      await act(async () => {
        await setLanguage("zh-CN");
      });
      rerender(
        <TranslationProvider>
          <LucideIconsList query="BookOpen" activeColor="#ff5500" onChange={onChange} />
        </TranslationProvider>
      );
      expect(screen.getByRole("button", { name: "打开的书" })).toBeTruthy();
    });

    it("unifies 首页 with 主页 search alias and uses clean single accessible names without stacked synonyms", async () => {
      await setLanguage("zh-CN");
      const onChange = vi.fn();

      const { rerender } = render(
        <TranslationProvider>
          <LucideIconsList query="首页" activeColor="#112233" onChange={onChange} />
        </TranslationProvider>
      );

      const homeButton = screen.getByRole("button", { name: "首页" });
      expect(screen.getAllByRole("button")).toHaveLength(1);
      const user = userEvent.setup();
      await user.click(homeButton);
      expect(onChange).toHaveBeenCalledWith({ name: "Home", color: "#112233" });

      // Alias 主页 still finds Home, while accessible name stays 首页
      rerender(
        <TranslationProvider>
          <LucideIconsList query="主页" activeColor="#112233" onChange={onChange} />
        </TranslationProvider>
      );
      expect(screen.getByRole("button", { name: "首页" })).toBeTruthy();

      // Clean single accessible names with synonym search support
      const assertSynonymSearch = async (query: string, expectedLabel: string, expectedName: string) => {
        rerender(
          <TranslationProvider>
            <LucideIconsList query={query} activeColor="#112233" onChange={onChange} />
          </TranslationProvider>
        );
        const button = screen.getByRole("button", { name: expectedLabel });
        await user.click(button);
        expect(onChange).toHaveBeenLastCalledWith({ name: expectedName, color: "#112233" });
      };

      await assertSynonymSearch("可见", "查看", "Eye");
      await assertSynonymSearch("不可见", "隐藏", "EyeOff");
      await assertSynonymSearch("钥匙", "密钥", "Key");
      await assertSynonymSearch("支持", "救生圈", "LifeBuoy");
      await assertSynonymSearch("爱心", "收藏", "Heart");

      // Switching to en disables Chinese aliases and enables English aliases
      await act(async () => {
        await setLanguage("en");
      });
      rerender(
        <TranslationProvider>
          <LucideIconsList query="主页" activeColor="#112233" onChange={onChange} />
        </TranslationProvider>
      );
      expect(screen.queryAllByRole("button")).toHaveLength(0);

      rerender(
        <TranslationProvider>
          <LucideIconsList query="homepage" activeColor="#112233" onChange={onChange} />
        </TranslationProvider>
      );
      expect(screen.getByRole("button", { name: "Home" })).toBeTruthy();
    });
  });

  describe("MaterialIconList", () => {
    it("renders all 200 icons in original order, keeps ligature visible for font rendering, and hides ligature from screen readers", async () => {
      await setLanguage("zh-CN");
      mockUseFontFaceObserver.mockReturnValue(true);

      render(
        <TranslationProvider>
          <MaterialIconList query="" activeColor="#6d7b8a" onChange={vi.fn()} />
        </TranslationProvider>
      );

      const buttons = screen.getAllByRole("button");
      expect(buttons).toHaveLength(200);
      expect(buttons[0].getAttribute("aria-label")).toBe("搜索");
      expect(buttons[buttons.length - 1].getAttribute("aria-label")).toBe("骷髅");

      const firstLigature = buttons[0].querySelector("span.material-symbols-rounded");
      expect(firstLigature?.textContent).toBe("search");
      expect(firstLigature?.getAttribute("aria-hidden")).toBe("true");
    });

    it("provides localized accessible names even when Material Symbols font has not loaded yet", async () => {
      await setLanguage("zh-CN");
      mockUseFontFaceObserver.mockReturnValue(false);

      const { rerender } = render(
        <TranslationProvider>
          <MaterialIconList query="看板" activeColor="#0088ff" onChange={vi.fn()} />
        </TranslationProvider>
      );

      const kanbanButton = screen.getByRole("button", { name: "看板视图" });
      expect(kanbanButton.getAttribute("aria-label")).toBe("看板视图");
      expect(kanbanButton.querySelector("span.material-symbols-rounded")).toBeNull();
      const placeholder = kanbanButton.querySelector("span");
      expect(placeholder?.getAttribute("aria-hidden")).toBe("true");

      // Switching to en refreshes filtering immediately (Chinese query no longer matches in en)
      await act(async () => {
        await setLanguage("en");
      });
      expect(screen.queryAllByRole("button")).toHaveLength(0);

      // With English query, button still exposes English accessible name while font is unloaded
      rerender(
        <TranslationProvider>
          <MaterialIconList query="kanban" activeColor="#0088ff" onChange={vi.fn()} />
        </TranslationProvider>
      );
      const enKanbanButton = screen.getByRole("button", { name: "Kanban view" });
      expect(enKanbanButton.getAttribute("aria-label")).toBe("Kanban view");
      expect(enKanbanButton.querySelector("span.material-symbols-rounded")).toBeNull();
    });

    it("supports Chinese semantic search, raw English search, live language switching, and preserves original onChange payload", async () => {
      await setLanguage("zh-CN");
      mockUseFontFaceObserver.mockReturnValue(true);
      const onChange = vi.fn();

      const { rerender } = render(
        <TranslationProvider>
          <MaterialIconList query="周期" activeColor="#22aa66" onChange={onChange} />
        </TranslationProvider>
      );

      const cycleButton = screen.getByRole("button", { name: "周期" });
      expect(screen.getAllByRole("button")).toHaveLength(1);
      const ligatureSpan = cycleButton.querySelector("span.material-symbols-rounded");
      expect(ligatureSpan?.textContent).toBe("cycle");
      expect(ligatureSpan?.getAttribute("aria-hidden")).toBe("true");

      const user = userEvent.setup();
      await user.click(cycleButton);
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith({ name: "cycle", color: "#22aa66" });

      // Raw English ligature search works under zh-CN
      rerender(
        <TranslationProvider>
          <MaterialIconList query="view_kanban" activeColor="#22aa66" onChange={onChange} />
        </TranslationProvider>
      );
      expect(screen.getByRole("button", { name: "看板视图" })).toBeTruthy();

      // Switch to English and verify live refresh
      await act(async () => {
        await setLanguage("en");
      });
      expect(screen.getByRole("button", { name: "Kanban view" })).toBeTruthy();
      expect(screen.queryByRole("button", { name: "看板视图" })).toBeNull();

      // English display-name search works under en
      rerender(
        <TranslationProvider>
          <MaterialIconList query="search history" activeColor="#22aa66" onChange={onChange} />
        </TranslationProvider>
      );
      const historyButton = screen.getByRole("button", { name: "Search history" });
      await user.click(historyButton);
      expect(onChange).toHaveBeenLastCalledWith({ name: "youtube_searched_for", color: "#22aa66" });
    });

    it("unifies 首页 with 主页 search alias and uses clean single accessible names without stacked synonyms", async () => {
      await setLanguage("zh-CN");
      mockUseFontFaceObserver.mockReturnValue(true);
      const onChange = vi.fn();

      const { rerender } = render(
        <TranslationProvider>
          <MaterialIconList query="首页" activeColor="#334455" onChange={onChange} />
        </TranslationProvider>
      );

      const homeButton = screen.getByRole("button", { name: "首页" });
      expect(screen.getAllByRole("button")).toHaveLength(1);
      const user = userEvent.setup();
      await user.click(homeButton);
      expect(onChange).toHaveBeenCalledWith({ name: "home", color: "#334455" });

      // Alias 主页 still finds home, while accessible name stays 首页
      rerender(
        <TranslationProvider>
          <MaterialIconList query="主页" activeColor="#334455" onChange={onChange} />
        </TranslationProvider>
      );
      expect(screen.getByRole("button", { name: "首页" })).toBeTruthy();

      // Clean single accessible names with synonym search support
      const assertSynonymSearch = async (query: string, expectedLabel: string, expectedName: string) => {
        rerender(
          <TranslationProvider>
            <MaterialIconList query={query} activeColor="#334455" onChange={onChange} />
          </TranslationProvider>
        );
        const button = screen.getByRole("button", { name: expectedLabel });
        await user.click(button);
        expect(onChange).toHaveBeenLastCalledWith({ name: expectedName, color: "#334455" });
      };

      await assertSynonymSearch("钥匙", "密钥", "key");
      await assertSynonymSearch("地球", "公开", "public");
      await assertSynonymSearch("导出", "输出", "output");
      await assertSynonymSearch("爱心", "收藏", "favorite");

      // Switching to en disables Chinese aliases and enables English aliases
      await act(async () => {
        await setLanguage("en");
      });
      rerender(
        <TranslationProvider>
          <MaterialIconList query="主页" activeColor="#334455" onChange={onChange} />
        </TranslationProvider>
      );
      expect(screen.queryAllByRole("button")).toHaveLength(0);

      rerender(
        <TranslationProvider>
          <MaterialIconList query="homepage" activeColor="#334455" onChange={onChange} />
        </TranslationProvider>
      );
      expect(screen.getByRole("button", { name: "Home" })).toBeTruthy();
    });
  });
});
