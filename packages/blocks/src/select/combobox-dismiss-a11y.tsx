/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect, useRef } from "react";

/**
 * Attribute placed on a `ComboboxContent` popup element to scope {@link ComboboxDismissA11y}
 * strictly to that popup instance without scanning the wider document.
 */
export const COMBOBOX_A11Y_POPUP_ATTR = "data-combobox-a11y-popup";

/**
 * Matches Base UI 1.8.0's internal `ComboboxInternalDismissButton` (`<span role="button">` with
 * `tabIndex: undefined` and `visuallyHiddenInput` 1x1 hidden inline styles) using structural and
 * ARIA semantics only — never by matching English `aria-label` text.
 */
function isInternalDismissButton(node: Element | null): node is HTMLElement {
  if (!(node instanceof HTMLElement)) return false;
  if (node.tagName !== "SPAN") return false;
  if (node.getAttribute("role") !== "button") return false;
  if (node.hasAttribute("tabindex")) return false;
  return node.style.width === "1px" && node.style.height === "1px" && node.style.overflow === "hidden";
}

function collectScopedDismissButtons(popup: HTMLElement): HTMLElement[] {
  const buttons: HTMLElement[] = [];

  // End dismiss button: rendered by Base UI ComboboxPopup immediately after the popup inside Positioner.
  if (isInternalDismissButton(popup.nextElementSibling)) {
    buttons.push(popup.nextElementSibling);
  }

  // Start dismiss button: rendered by Base UI ComboboxInput immediately before <input role="combobox">.
  const comboboxInput = popup.querySelector('input[role="combobox"]');
  if (comboboxInput && isInternalDismissButton(comboboxInput.previousElementSibling)) {
    buttons.push(comboboxInput.previousElementSibling);
  }

  return buttons;
}

export type ComboboxDismissA11yProps = {
  /** Localized accessible name for Base UI's internal visually-hidden dismiss controls. */
  label: string;
};

/**
 * Localizes Base UI 1.8.0's internal `ComboboxInternalDismissButton` `aria-label` strictly within
 * the enclosing popup (`data-combobox-a11y-popup`), preserving `modal` focus trapping, keyboard
 * handling, and screen-reader dismiss behavior without global DOM scanning or English text lookup.
 */
export function ComboboxDismissA11y({ label }: ComboboxDismissA11yProps) {
  const sentinelRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const popup = sentinel.closest<HTMLElement>(`[${COMBOBOX_A11Y_POPUP_ATTR}]`);
    if (!popup) return;

    const observedButtons = new Set<HTMLElement>();

    const syncDismissLabels = () => {
      const buttons = collectScopedDismissButtons(popup);
      for (const button of buttons) {
        if (button.getAttribute("aria-label") !== label) {
          button.setAttribute("aria-label", label);
        }
        if (!observedButtons.has(button)) {
          observedButtons.add(button);
          attrObserver.observe(button, { attributes: true, attributeFilter: ["aria-label"] });
        }
      }
    };

    const attrObserver = new MutationObserver(() => {
      syncDismissLabels();
    });

    syncDismissLabels();

    // Watch only this popup's immediate positioner and the search input's immediate parent in case
    // Base UI mounts or remounts either internal dismiss button after this sentinel commits.
    const structureObserver = new MutationObserver(() => {
      syncDismissLabels();
    });

    if (popup.parentElement) {
      structureObserver.observe(popup.parentElement, { childList: true });
    }
    const comboboxInput = popup.querySelector('input[role="combobox"]');
    if (comboboxInput?.parentElement) {
      structureObserver.observe(comboboxInput.parentElement, { childList: true });
    }

    return () => {
      attrObserver.disconnect();
      structureObserver.disconnect();
      observedButtons.clear();
    };
  }, [label]);

  return <span hidden ref={sentinelRef} />;
}

ComboboxDismissA11y.displayName = "blocks.ComboboxDismissA11y";
