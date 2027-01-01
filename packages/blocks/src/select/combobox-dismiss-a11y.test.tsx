/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  Combobox,
  ComboboxContent,
  ComboboxItem,
  ComboboxList,
  ComboboxSearch,
  ComboboxTrigger,
} from "@makeplane/propel/components/combobox";
import { initPromise, setLanguage, TranslationProvider, useTranslation } from "@plane/i18n";
import { COMBOBOX_A11Y_POPUP_ATTR, ComboboxDismissA11y } from "./combobox-dismiss-a11y";
import { Select } from "./select";

type TOption = { id: string; label: string };

const SAMPLE_OPTIONS: TOption[] = [
  { id: "asia_shanghai", label: "北京" },
  { id: "asia_yangon", label: "仰光" },
  { id: "utc", label: "UTC" },
];

function openTrigger(trigger: HTMLElement) {
  fireEvent.pointerDown(trigger);
  fireEvent.mouseUp(trigger);
  fireEvent.click(trigger);
}

function createInternalDismissButton() {
  const el = document.createElement("span");
  el.setAttribute("role", "button");
  el.setAttribute("aria-label", "Dismiss");
  el.style.width = "1px";
  el.style.height = "1px";
  el.style.overflow = "hidden";
  return el;
}

function ModalComboboxHarness({ onOpenChange }: { onOpenChange?: (open: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <Combobox defaultValue="asia_shanghai" onOpenChange={onOpenChange}>
      <ComboboxTrigger size="md" aria-label={t("common.select_timezone")}>
        {t("common.select_timezone")}
      </ComboboxTrigger>
      <ComboboxContent
        {...{ [COMBOBOX_A11Y_POPUP_ATTR]: "" }}
        aria-label={t("common.select_timezone")}
        search={<ComboboxSearch aria-label={t("common.search.label")} placeholder={t("common.search.label")} />}
      >
        <ComboboxDismissA11y label={t("close")} />
        <ComboboxList aria-label={t("common.select_timezone")}>
          {SAMPLE_OPTIONS.map((option) => (
            <ComboboxItem key={option.id} value={option.id} label={option.label} />
          ))}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

describe("ComboboxDismissA11y & SelectRoot open-state bilingual accessibility", () => {
  beforeEach(async () => {
    await initPromise;
    await setLanguage("en");
  });

  it("localizes both start and end internal dismiss buttons in zh-CN, survives typing re-renders, switches en <-> zh-CN, and preserves dismiss click", async () => {
    await setLanguage("zh-CN");
    const onOpenChange = vi.fn();

    render(
      <TranslationProvider>
        <div>
          <span
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
            role="button"
            aria-label="Dismiss"
            style={{ width: "1px", height: "1px", overflow: "hidden", position: "absolute" }}
            data-testid="outside-dismiss"
          />
          <ModalComboboxHarness onOpenChange={onOpenChange} />
        </div>
      </TranslationProvider>
    );

    const trigger = screen.getByRole("combobox", { name: "选择时区" });
    openTrigger(trigger);

    await waitFor(() => {
      const dialog = screen.getByRole("dialog", { name: "选择时区" });
      expect(dialog).toBeTruthy();
      const listbox = screen.getByRole("listbox", { name: "选择时区" });
      expect(listbox).toBeTruthy();
      expect(screen.queryByRole("listbox", { name: "Suggestions" })).toBeNull();

      const popup = document.querySelector<HTMLElement>(`[${COMBOBOX_A11Y_POPUP_ATTR}]`);
      expect(popup).not.toBeNull();
      const positioner = popup!.parentElement!;
      const dismissButtons = Array.from(positioner.querySelectorAll<HTMLElement>('span[role="button"]'));
      expect(dismissButtons).toHaveLength(2);
      expect(dismissButtons.map((el) => el.getAttribute("aria-label"))).toEqual(["关闭", "关闭"]);
      expect(positioner.querySelector('[aria-label="Dismiss"]')).toBeNull();
    });

    // Outside unrelated span[role="button"] must never be touched (no global DOM scanning).
    expect(screen.getByTestId("outside-dismiss").getAttribute("aria-label")).toBe("Dismiss");

    // Typing in the search input re-renders Base UI's ComboboxInput; dismiss labels must stay localized.
    const searchInput = screen.getByRole("combobox", { name: "搜索" });
    fireEvent.change(searchInput, { target: { value: "仰光" } });

    await waitFor(() => {
      const popup = document.querySelector<HTMLElement>(`[${COMBOBOX_A11Y_POPUP_ATTR}]`);
      const positioner = popup!.parentElement!;
      const dismissButtons = Array.from(positioner.querySelectorAll<HTMLElement>('span[role="button"]'));
      expect(dismissButtons).toHaveLength(2);
      expect(dismissButtons.map((el) => el.getAttribute("aria-label"))).toEqual(["关闭", "关闭"]);
      expect(positioner.querySelector('[aria-label="Dismiss"]')).toBeNull();
    });

    // Switching language while open updates listbox and both dismiss buttons to English and back to zh-CN.
    await act(async () => {
      await setLanguage("en");
    });

    await waitFor(() => {
      expect(screen.getByRole("listbox", { name: "Select a timezone" })).toBeTruthy();
      const popup = document.querySelector<HTMLElement>(`[${COMBOBOX_A11Y_POPUP_ATTR}]`);
      const positioner = popup!.parentElement!;
      const dismissButtons = Array.from(positioner.querySelectorAll<HTMLElement>('span[role="button"]'));
      expect(dismissButtons).toHaveLength(2);
      expect(dismissButtons.map((el) => el.getAttribute("aria-label"))).toEqual(["Close", "Close"]);
    });

    await act(async () => {
      await setLanguage("zh-CN");
    });

    await waitFor(() => {
      const popup = document.querySelector<HTMLElement>(`[${COMBOBOX_A11Y_POPUP_ATTR}]`);
      const positioner = popup!.parentElement!;
      const dismissButtons = Array.from(positioner.querySelectorAll<HTMLElement>('span[role="button"]'));
      expect(dismissButtons.map((el) => el.getAttribute("aria-label"))).toEqual(["关闭", "关闭"]);
    });

    // Clicking the localized dismiss button closes the popup cleanly.
    const popup = document.querySelector<HTMLElement>(`[${COMBOBOX_A11Y_POPUP_ATTR}]`)!;
    const endDismiss = popup.nextElementSibling as HTMLElement;
    fireEvent.click(endDismiss);

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
  });

  it("localizes SelectRoot internal dismiss buttons in both modal={true} and showSearch={false} modes", async () => {
    await setLanguage("zh-CN");
    const onChange = vi.fn();

    const { unmount } = render(
      <TranslationProvider>
        <Select<TOption>
          modal
          getValues={() => SAMPLE_OPTIONS}
          value={SAMPLE_OPTIONS[0]}
          onChange={onChange}
          getOptionValue={(o) => o.id}
          getOptionLabel={(o) => o.label}
          placeholder="选择时区"
        >
          <Select.Trigger variant="pill-md">北京</Select.Trigger>
        </Select>
      </TranslationProvider>
    );

    openTrigger(screen.getByRole("button", { name: "选择时区, 北京" }));

    await waitFor(() => {
      const popup = document.querySelector<HTMLElement>(`[${COMBOBOX_A11Y_POPUP_ATTR}]`);
      expect(popup).not.toBeNull();
      const positioner = popup!.parentElement!;
      const dismissButtons = Array.from(positioner.querySelectorAll<HTMLElement>('span[role="button"]'));
      expect(dismissButtons).toHaveLength(2);
      expect(dismissButtons.map((el) => el.getAttribute("aria-label"))).toEqual(["关闭", "关闭"]);
      expect(positioner.querySelector('[aria-label="Dismiss"]')).toBeNull();
      expect(screen.getByRole("listbox", { name: "选择时区" })).toBeTruthy();
    });

    unmount();

    // With default modal={false} and showSearch={false}, Base UI keeps inputInsidePopup=true so
    // no internal dismiss buttons are rendered and no English "Dismiss" or "Suggestions" leaks.
    render(
      <TranslationProvider>
        <Select<TOption>
          showSearch={false}
          getValues={() => SAMPLE_OPTIONS}
          value={SAMPLE_OPTIONS[0]}
          onChange={onChange}
          getOptionValue={(o) => o.id}
          getOptionLabel={(o) => o.label}
          placeholder="优先级"
        >
          <Select.Trigger variant="pill-md">北京</Select.Trigger>
        </Select>
      </TranslationProvider>
    );

    openTrigger(screen.getByRole("button", { name: "优先级, 北京" }));

    await waitFor(() => {
      const popup = document.querySelector<HTMLElement>(`[${COMBOBOX_A11Y_POPUP_ATTR}]`);
      expect(popup).not.toBeNull();
      const positioner = popup!.parentElement!;
      const dismissButtons = Array.from(positioner.querySelectorAll<HTMLElement>('span[role="button"]'));
      expect(dismissButtons).toHaveLength(0);
      expect(positioner.querySelector('[aria-label="Dismiss"]')).toBeNull();
      expect(screen.getByRole("listbox", { name: "优先级" })).toBeTruthy();
    });
  });

  it("drops detached dismiss buttons and immediately localizes & observes remounted buttons while the popup stays open", async () => {
    await setLanguage("zh-CN");

    const observeSpy = vi.spyOn(MutationObserver.prototype, "observe");
    const disconnectSpy = vi.spyOn(MutationObserver.prototype, "disconnect");

    try {
      const { unmount } = render(
        <TranslationProvider>
          <ModalComboboxHarness />
        </TranslationProvider>
      );

      openTrigger(screen.getByRole("combobox", { name: "选择时区" }));

      let popup!: HTMLElement;
      let oldStartDismiss!: HTMLElement;
      let oldEndDismiss!: HTMLElement;
      let searchInput!: HTMLElement;

      await waitFor(() => {
        const foundPopup = document.querySelector<HTMLElement>(`[${COMBOBOX_A11Y_POPUP_ATTR}]`);
        expect(foundPopup).not.toBeNull();
        popup = foundPopup!;
        searchInput = popup.querySelector<HTMLElement>('input[role="combobox"]')!;
        expect(searchInput).not.toBeNull();
        oldStartDismiss = searchInput.previousElementSibling as HTMLElement;
        oldEndDismiss = popup.nextElementSibling as HTMLElement;
        expect(oldStartDismiss.getAttribute("aria-label")).toBe("关闭");
        expect(oldEndDismiss.getAttribute("aria-label")).toBe("关闭");
      });

      // Simulate Base UI remounting both internal dismiss buttons while the popup stays open.
      observeSpy.mockClear();
      disconnectSpy.mockClear();

      const newStartDismiss = createInternalDismissButton();
      const newEndDismiss = createInternalDismissButton();
      oldStartDismiss.replaceWith(newStartDismiss);
      oldEndDismiss.replaceWith(newEndDismiss);

      await waitFor(() => {
        expect(newStartDismiss.getAttribute("aria-label")).toBe("关闭");
        expect(newEndDismiss.getAttribute("aria-label")).toBe("关闭");
      });

      // Observer disconnected old targets and re-bound only live targets (never the detached buttons).
      expect(disconnectSpy).toHaveBeenCalled();
      const observedTargetsAfterRemount = observeSpy.mock.calls.map(([target]) => target);
      expect(observedTargetsAfterRemount).toContain(newStartDismiss);
      expect(observedTargetsAfterRemount).toContain(newEndDismiss);
      expect(observedTargetsAfterRemount).not.toContain(oldStartDismiss);
      expect(observedTargetsAfterRemount).not.toContain(oldEndDismiss);

      // Mutating detached old buttons must NOT be intercepted or overwritten.
      oldStartDismiss.setAttribute("aria-label", "Dismiss");
      oldEndDismiss.setAttribute("aria-label", "Dismiss");

      // Mutating newly remounted live buttons MUST immediately re-sync to localized label.
      newStartDismiss.setAttribute("aria-label", "Dismiss");
      newEndDismiss.setAttribute("aria-label", "Dismiss");

      await waitFor(() => {
        expect(newStartDismiss.getAttribute("aria-label")).toBe("关闭");
        expect(newEndDismiss.getAttribute("aria-label")).toBe("关闭");
      });
      expect(oldStartDismiss.getAttribute("aria-label")).toBe("Dismiss");
      expect(oldEndDismiss.getAttribute("aria-label")).toBe("Dismiss");

      // Removing a button without immediate replacement also disconnects & drops it; later remount re-localizes.
      observeSpy.mockClear();
      disconnectSpy.mockClear();
      newEndDismiss.remove();

      await waitFor(() => {
        expect(disconnectSpy).toHaveBeenCalled();
      });

      newEndDismiss.setAttribute("aria-label", "Dismiss");
      const readdedEndDismiss = createInternalDismissButton();
      popup.after(readdedEndDismiss);

      await waitFor(() => {
        expect(readdedEndDismiss.getAttribute("aria-label")).toBe("关闭");
      });
      expect(newEndDismiss.getAttribute("aria-label")).toBe("Dismiss");

      // Switching language updates only live buttons, leaving detached nodes untouched.
      await act(async () => {
        await setLanguage("en");
      });

      await waitFor(() => {
        expect(newStartDismiss.getAttribute("aria-label")).toBe("Close");
        expect(readdedEndDismiss.getAttribute("aria-label")).toBe("Close");
      });
      expect(oldStartDismiss.getAttribute("aria-label")).toBe("Dismiss");
      expect(oldEndDismiss.getAttribute("aria-label")).toBe("Dismiss");
      expect(newEndDismiss.getAttribute("aria-label")).toBe("Dismiss");

      unmount();
    } finally {
      observeSpy.mockRestore();
      disconnectSpy.mockRestore();
    }
  });
});
