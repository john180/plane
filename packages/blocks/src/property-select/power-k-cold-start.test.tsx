/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import React, { useState } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { TranslationProvider, i18nInstance, initPromise, setLanguage } from "@plane/i18n";
import type { TIssue, TIssuePriorities } from "@plane/types";

vi.mock("../../../../apps/web/components/power-k/ui/modal/command-item-shortcut-badge", () => ({
  KeySequenceBadge: () => null,
  ShortcutBadge: () => null,
}));

vi.mock("../../../../apps/web/components/power-k/ui/pages/context-based", () => ({
  CONTEXT_ENTITY_MAP: {
    work_item: { i18n_title: "power_k.contextual_actions.work_item.title" },
    page: { i18n_title: "power_k.contextual_actions.page.title" },
    cycle: { i18n_title: "power_k.contextual_actions.cycle.title" },
    module: { i18n_title: "power_k.contextual_actions.module.title" },
  },
}));

const importFromWeb = <T,>(relativePath: string): Promise<T> => {
  const targetUrl = new URL(`../../../../${relativePath}`, String(import.meta.url)).href;
  return import(/* @vite-ignore */ targetUrl) as Promise<T>;
};

type TCmdkModule = {
  Command: React.ForwardRefExoticComponent<
    React.HTMLAttributes<HTMLDivElement> & {
      filter?: (value: string, search: string, keywords?: string[]) => number;
      shouldFilter?: boolean;
      children?: React.ReactNode;
    }
  > & {
    Input: React.ForwardRefExoticComponent<
      React.InputHTMLAttributes<HTMLInputElement> & {
        value?: string;
        onValueChange?: (search: string) => void;
      }
    >;
    List: React.ForwardRefExoticComponent<React.HTMLAttributes<HTMLDivElement>>;
    Group: React.ForwardRefExoticComponent<React.HTMLAttributes<HTMLDivElement> & { heading?: React.ReactNode }>;
    Item: React.ForwardRefExoticComponent<
      React.HTMLAttributes<HTMLDivElement> & {
        value?: string;
        keywords?: string[];
        onSelect?: (value: string) => void;
        disabled?: boolean;
      }
    >;
  };
};

type TBilingualSearchModule = {
  filterPowerKCommand: (i18nValue: string, search: string, keywords?: string[]) => number;
};

type TCommandItemModule = {
  PowerKModalCommandItem: React.ComponentType<{
    label: string | React.ReactNode;
    value?: string;
    keywords?: string[];
    isSelected?: boolean;
    onSelect: () => void;
  }>;
};

type TPrioritiesMenuModule = {
  PowerKWorkItemPrioritiesMenu: React.ComponentType<{
    handleSelect: (priority: TIssuePriorities) => void;
    workItemDetails: TIssue;
  }>;
};

type TThemesMenuModule = {
  PowerKPreferencesThemesMenu: React.ComponentType<{
    onSelect: (theme: string) => void;
  }>;
};

type TCommandRendererModule = {
  CommandRenderer: React.ComponentType<{
    commands: Array<{
      id: string;
      type: "action";
      group: "preferences" | "creation";
      i18n_title: string;
      keywords?: string[];
      action: () => void;
      isEnabled: () => boolean;
      isVisible: () => boolean;
    }>;
    context: { activeContext: null };
    onCommandSelect: (command: { id: string }) => void;
  }>;
};

describe("Power K English cold-start bilingual search with real cmdk@1.1.1 & i18next-icu", () => {
  let Command: TCmdkModule["Command"];
  let filterPowerKCommand: TBilingualSearchModule["filterPowerKCommand"];
  let PowerKModalCommandItem: TCommandItemModule["PowerKModalCommandItem"];
  let PowerKWorkItemPrioritiesMenu: TPrioritiesMenuModule["PowerKWorkItemPrioritiesMenu"];
  let PowerKPreferencesThemesMenu: TThemesMenuModule["PowerKPreferencesThemesMenu"];
  let CommandRenderer: TCommandRendererModule["CommandRenderer"];

  beforeAll(async () => {
    const [, cmdkMod, searchMod, itemMod, prioritiesMod, themesMod, commandMod] = await Promise.all([
      initPromise,
      importFromWeb<TCmdkModule>("apps/web/node_modules/cmdk/dist/index.mjs"),
      importFromWeb<TBilingualSearchModule>("apps/web/components/power-k/ui/renderer/bilingual-search.ts"),
      importFromWeb<TCommandItemModule>("apps/web/components/power-k/ui/modal/command-item.tsx"),
      importFromWeb<TPrioritiesMenuModule>(
        "apps/web/components/power-k/ui/pages/context-based/work-item/priorities-menu.tsx"
      ),
      importFromWeb<TThemesMenuModule>("apps/web/components/power-k/ui/pages/preferences/themes-menu.tsx"),
      importFromWeb<TCommandRendererModule>("apps/web/components/power-k/ui/renderer/command.tsx"),
    ]);

    Command = cmdkMod.Command;
    filterPowerKCommand = searchMod.filterPowerKCommand;
    PowerKModalCommandItem = itemMod.PowerKModalCommandItem;
    PowerKWorkItemPrioritiesMenu = prioritiesMod.PowerKWorkItemPrioritiesMenu;
    PowerKPreferencesThemesMenu = themesMod.PowerKPreferencesThemesMenu;
    CommandRenderer = commandMod.CommandRenderer;
  }, 30_000);

  afterAll(async () => {
    await setLanguage("en");
  });

  function PaletteShell({ children }: { children: React.ReactNode }) {
    const [search, setSearch] = useState("");
    return (
      <TranslationProvider>
        <Command filter={filterPowerKCommand} shouldFilter={search.length > 0}>
          <Command.Input aria-label="Power K search" value={search} onValueChange={setSearch} />
          <Command.List>{children}</Command.List>
        </Command>
      </TranslationProvider>
    );
  }

  it("renders before zh-CN loads, searches zh/en without reopening, and switches zh-CN -> en cleanly across priorities, themes, and commands", async () => {
    // Verify genuine English cold start: zero zh-CN bundles loaded beforehand
    expect(i18nInstance.language).toBe("en");
    expect(i18nInstance.hasResourceBundle("zh-CN", "work-item-activity")).toBe(false);
    expect(i18nInstance.hasResourceBundle("zh-CN", "common")).toBe(false);
    expect(i18nInstance.hasResourceBundle("zh-CN", "power-k")).toBe(false);
    expect(i18nInstance.hasResourceBundle("zh-CN", "dashboard")).toBe(false);

    // 1. Priorities menu: mounts BEFORE zh-CN/work-item-activity is loaded
    const handlePrioritySelect = vi.fn();
    const prioritiesRender = render(
      <PaletteShell>
        <PowerKWorkItemPrioritiesMenu
          handleSelect={handlePrioritySelect}
          workItemDetails={{ priority: "medium" } as TIssue}
        />
      </PaletteShell>
    );

    // Wait for mount-time targeted load to finish (no closing/reopening of palette)
    await waitFor(() => {
      expect(i18nInstance.hasResourceBundle("zh-CN", "work-item-activity")).toBe(true);
    });

    // Global language stays English; unrelated zh-CN namespaces remain unloaded
    expect(i18nInstance.language).toBe("en");
    expect(i18nInstance.hasResourceBundle("zh-CN", "common")).toBe(false);
    expect(i18nInstance.hasResourceBundle("zh-CN", "power-k")).toBe(false);
    expect(i18nInstance.hasResourceBundle("zh-CN", "dashboard")).toBe(false);

    const priorityInput = screen.getByLabelText("Power K search");
    const getVisibleOptions = () => screen.getAllByRole("option").map((el) => el.textContent?.trim());

    expect(getVisibleOptions()).toEqual(["Urgent", "High", "Medium", "Low", "None"]);

    const assertQueryMatches = async (query: string, expectedLabels: string[]) => {
      fireEvent.change(priorityInput, { target: { value: query } });
      await waitFor(() => {
        expect(getVisibleOptions()).toEqual(expectedLabels);
      });
    };

    // Search all 5 priorities by Chinese keywords without reopening the palette
    await assertQueryMatches("紧急", ["Urgent"]);
    await assertQueryMatches("高", ["High"]);
    await assertQueryMatches("中", ["Medium"]);
    await assertQueryMatches("低", ["Low"]);
    await assertQueryMatches("无", ["None"]);

    // Select via Enter on Chinese query ("无" -> "none")
    fireEvent.keyDown(priorityInput, { key: "Enter" });
    expect(handlePrioritySelect).toHaveBeenLastCalledWith("none");

    // English queries also work
    fireEvent.change(priorityInput, { target: { value: "Urgent" } });
    await waitFor(() => {
      expect(getVisibleOptions()).toEqual(["Urgent"]);
    });
    fireEvent.keyDown(priorityInput, { key: "Enter" });
    expect(handlePrioritySelect).toHaveBeenLastCalledWith("urgent");

    // Keyboard navigation (ArrowDown + Enter) selects the second item ("high")
    fireEvent.change(priorityInput, { target: { value: "" } });
    await waitFor(() => {
      expect(getVisibleOptions()).toEqual(["Urgent", "High", "Medium", "Low", "None"]);
    });
    fireEvent.keyDown(priorityInput, { key: "ArrowDown" });
    fireEvent.keyDown(priorityInput, { key: "Enter" });
    expect(handlePrioritySelect).toHaveBeenLastCalledWith("high");

    prioritiesRender.unmount();

    // 2. Themes menu: mounts BEFORE zh-CN/common is loaded
    expect(i18nInstance.hasResourceBundle("zh-CN", "common")).toBe(false);
    const handleThemeSelect = vi.fn();
    const themesRender = render(
      <PaletteShell>
        <PowerKPreferencesThemesMenu onSelect={handleThemeSelect} />
      </PaletteShell>
    );

    await waitFor(() => {
      expect(i18nInstance.hasResourceBundle("zh-CN", "common")).toBe(true);
    });
    expect(i18nInstance.hasResourceBundle("zh-CN", "power-k")).toBe(false);
    expect(i18nInstance.hasResourceBundle("zh-CN", "dashboard")).toBe(false);

    const themeInput = screen.getByLabelText("Power K search");
    fireEvent.change(themeInput, { target: { value: "深色" } });
    await waitFor(() => {
      expect(getVisibleOptions()).toEqual(["Dark", "Dark high contrast"]);
    });
    fireEvent.keyDown(themeInput, { key: "Enter" });
    expect(handleThemeSelect).toHaveBeenLastCalledWith("dark");

    fireEvent.change(themeInput, { target: { value: "系统" } });
    await waitFor(() => {
      expect(getVisibleOptions()).toEqual(["System Preference"]);
    });

    themesRender.unmount();

    // 3. Ordinary commands (CommandRenderer): mounts BEFORE zh-CN/power-k is loaded
    expect(i18nInstance.hasResourceBundle("zh-CN", "power-k")).toBe(false);
    const handleCommandSelect = vi.fn();
    const sampleCommands = [
      {
        id: "update-theme",
        type: "action" as const,
        group: "preferences" as const,
        i18n_title: "power_k.preferences_actions.update_theme",
        action: () => {},
        isEnabled: () => true,
        isVisible: () => true,
      },
      {
        id: "create-work-item",
        type: "action" as const,
        group: "creation" as const,
        i18n_title: "power_k.creation_actions.create_work_item",
        action: () => {},
        isEnabled: () => true,
        isVisible: () => true,
      },
    ];

    const commandsRender = render(
      <PaletteShell>
        <CommandRenderer
          commands={sampleCommands}
          context={{ activeContext: null }}
          onCommandSelect={handleCommandSelect}
        />
      </PaletteShell>
    );

    await waitFor(() => {
      expect(i18nInstance.hasResourceBundle("zh-CN", "power-k")).toBe(true);
    });
    // Still no full preload: dashboard remains unloaded
    expect(i18nInstance.hasResourceBundle("zh-CN", "dashboard")).toBe(false);

    const commandInput = screen.getByLabelText("Power K search");
    fireEvent.change(commandInput, { target: { value: "主题" } });
    await waitFor(() => {
      expect(getVisibleOptions()).toEqual(["Change interface theme"]);
    });
    fireEvent.keyDown(commandInput, { key: "Enter" });
    expect(handleCommandSelect).toHaveBeenLastCalledWith(expect.objectContaining({ id: "update-theme" }));

    commandsRender.unmount();

    // 4. Switch language en -> zh-CN -> en: verify zero i18next-icu cache pollution!
    const switchRender = render(
      <PaletteShell>
        <PowerKWorkItemPrioritiesMenu
          handleSelect={handlePrioritySelect}
          workItemDetails={{ priority: "urgent" } as TIssue}
        />
      </PaletteShell>
    );

    expect(getVisibleOptions()).toEqual(["Urgent", "High", "Medium", "Low", "None"]);

    await act(async () => {
      await setLanguage("zh-CN");
    });

    await waitFor(() => {
      expect(getVisibleOptions()).toEqual(["紧急", "高", "中", "低", "无"]);
    });
    expect(i18nInstance.t("work_item_activity.priority.urgent")).toBe("紧急");
    expect(i18nInstance.t("power_k.preferences_actions.update_theme")).toContain("主题");
    expect(i18nInstance.t("dark")).toBe("深色");

    await act(async () => {
      await setLanguage("en");
    });

    await waitFor(() => {
      expect(getVisibleOptions()).toEqual(["Urgent", "High", "Medium", "Low", "None"]);
    });

    switchRender.unmount();
  });

  it("re-registers cmdk@1.1.1 keywords when label/value stay identical and zh-CN keywords arrive asynchronously", async () => {
    const onSelect = vi.fn();

    function ControlledHarness({ zhReady }: { zhReady: boolean }) {
      const [search, setSearch] = useState("");
      return (
        <Command filter={filterPowerKCommand} shouldFilter={search.length > 0}>
          <Command.Input aria-label="Async keywords search" value={search} onValueChange={setSearch} />
          <Command.List>
            <Command.Group>
              <PowerKModalCommandItem
                label="Urgent"
                keywords={zhReady ? ["Urgent", "紧急", "urgent"] : ["Urgent", "urgent"]}
                onSelect={() => onSelect("urgent")}
              />
              <PowerKModalCommandItem
                label="Low"
                keywords={zhReady ? ["Low", "低", "low"] : ["Low", "low"]}
                onSelect={() => onSelect("low")}
              />
              <PowerKModalCommandItem
                label="None"
                keywords={zhReady ? ["None", "无", "none"] : ["None", "none"]}
                onSelect={() => onSelect("none")}
              />
            </Command.Group>
          </Command.List>
        </Command>
      );
    }

    const { rerender } = render(<ControlledHarness zhReady={false} />);
    const input = screen.getByLabelText("Async keywords search");

    // Before zh keywords arrive, English works and Chinese does not match yet
    fireEvent.change(input, { target: { value: "Urgent" } });
    await waitFor(() => {
      expect(screen.getAllByRole("option").map((el) => el.textContent?.trim())).toEqual(["Urgent"]);
    });

    fireEvent.change(input, { target: { value: "紧急" } });
    await waitFor(() => {
      expect(screen.queryAllByRole("option")).toEqual([]);
    });

    // Rerender with the exact same label/value, now including zh-CN keywords
    rerender(<ControlledHarness zhReady />);

    // Already-typed Chinese query immediately matches without closing/reopening
    await waitFor(() => {
      expect(screen.getAllByRole("option").map((el) => el.textContent?.trim())).toEqual(["Urgent"]);
    });

    fireEvent.change(input, { target: { value: "低" } });
    await waitFor(() => {
      expect(screen.getAllByRole("option").map((el) => el.textContent?.trim())).toEqual(["Low"]);
    });

    fireEvent.change(input, { target: { value: "无" } });
    await waitFor(() => {
      expect(screen.getAllByRole("option").map((el) => el.textContent?.trim())).toEqual(["None"]);
    });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledWith("none");
  });
});
