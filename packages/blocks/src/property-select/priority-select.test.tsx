/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initPromise, setLanguage, TranslationProvider } from "@plane/i18n";
import { PrioritySelect } from "./priority-select";

describe("PrioritySelect localization", () => {
  beforeEach(async () => {
    await initPromise;
    await act(async () => {
      await setLanguage("en");
    });
  });

  afterEach(async () => {
    await act(async () => {
      await setLanguage("en");
    });
  });

  it("updates selected label and options when switching between en and zh-CN while emitting raw priority keys", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <TranslationProvider>
        <PrioritySelect value="urgent" onChange={onChange} variant="pill-md" />
      </TranslationProvider>
    );

    const trigger = screen.getByRole("button");
    expect(trigger.textContent).toContain("Urgent");

    await act(async () => {
      await setLanguage("zh-CN");
    });

    expect(trigger.textContent).toContain("紧急");

    await user.click(trigger);

    const expectedZhLabels = ["紧急", "高", "中", "低", "无"];
    await Promise.all(
      expectedZhLabels.map(async (label) => {
        expect(await screen.findByRole("option", { name: label })).toBeTruthy();
      })
    );

    await user.click(screen.getByRole("option", { name: "高" }));
    expect(onChange).toHaveBeenCalledWith("high");

    await act(async () => {
      await setLanguage("en");
    });

    const combobox = screen.getByRole("combobox");
    expect(combobox.textContent).toContain("Urgent");
    await user.click(combobox);
    const expectedEnLabels = ["Urgent", "High", "Medium", "Low", "None"];
    await Promise.all(
      expectedEnLabels.map(async (label) => {
        expect(await screen.findByRole("option", { name: label })).toBeTruthy();
      })
    );

    await user.click(screen.getByRole("option", { name: "None" }));
    expect(onChange).toHaveBeenCalledWith("none");
  });

  it("renders placeholder when no priority is selected", () => {
    render(
      <TranslationProvider>
        <PrioritySelect value={null} onChange={vi.fn()} variant="pill-md" placeholder="Select priority" />
      </TranslationProvider>
    );

    expect(screen.getByRole("button").textContent).toContain("Select priority");
  });
});
