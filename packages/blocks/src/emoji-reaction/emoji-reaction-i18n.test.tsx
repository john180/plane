/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { initPromise, setLanguage, TranslationProvider } from "@plane/i18n";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { EmojiReaction } from "./emoji-reaction";

describe("EmojiReaction real TranslationProvider bilingual regression", () => {
  beforeAll(async () => {
    await initPromise;
  });

  afterEach(async () => {
    await setLanguage("en");
  });

  it("renders localized aria-label with and without count, supports click and aria-pressed, and switches en -> zh-CN -> en", async () => {
    await setLanguage("en");
    const user = userEvent.setup();
    const onReactionClick = vi.fn();

    const { rerender } = render(
      <TranslationProvider>
        <EmojiReaction emoji="👍" count={3} reacted={false} onReactionClick={onReactionClick} />
      </TranslationProvider>
    );

    const enWithCount = screen.getByRole("button", { name: "Add reaction: 👍 (3)" });
    expect(enWithCount.getAttribute("aria-pressed")).toBe("false");

    await user.click(enWithCount);
    expect(onReactionClick).toHaveBeenCalledTimes(1);
    expect(onReactionClick).toHaveBeenCalledWith("👍");

    await act(async () => {
      await setLanguage("zh-CN");
    });

    const zhWithCount = screen.getByRole("button", { name: "添加表情回应：👍（3）" });
    expect(zhWithCount.getAttribute("aria-pressed")).toBe("false");

    rerender(
      <TranslationProvider>
        <EmojiReaction emoji="👍" count={3} reacted showCount={false} onReactionClick={onReactionClick} />
      </TranslationProvider>
    );

    const zhWithoutCount = screen.getByRole("button", { name: "添加表情回应：👍" });
    expect(zhWithoutCount.getAttribute("aria-pressed")).toBe("true");

    rerender(
      <TranslationProvider>
        <EmojiReaction emoji="🎉" count={0} reacted={false} onReactionClick={onReactionClick} />
      </TranslationProvider>
    );

    expect(screen.getByRole("button", { name: "添加表情回应：🎉" }).getAttribute("aria-pressed")).toBe("false");

    await act(async () => {
      await setLanguage("en");
    });

    expect(screen.getByRole("button", { name: "Add reaction: 🎉" })).toBeDefined();

    rerender(
      <TranslationProvider>
        <EmojiReaction emoji="🎉" count={4} reacted onReactionClick={onReactionClick} />
      </TranslationProvider>
    );

    const enRoundTrip = screen.getByRole("button", { name: "Add reaction: 🎉 (4)" });
    expect(enRoundTrip.getAttribute("aria-pressed")).toBe("true");
    await user.click(enRoundTrip);
    expect(onReactionClick).toHaveBeenCalledTimes(2);
    expect(onReactionClick).toHaveBeenLastCalledWith("🎉");
  });

  it("renders English user list tooltip for short, truncated, and empty user lists under en", async () => {
    await setLanguage("en");
    const user = userEvent.setup();

    const { rerender } = render(
      <TranslationProvider>
        <EmojiReaction emoji="👍" count={2} users={["Alice", "Bob"]} />
      </TranslationProvider>
    );

    await user.hover(screen.getByRole("button", { name: "Add reaction: 👍 (2)" }));
    expect(await screen.findByText("👍: Alice, Bob")).toBeDefined();

    const manyUsers = ["Ann", "Ben", "Cal", "Dee", "Eve", "Fay", "Gus"];
    rerender(
      <TranslationProvider>
        <EmojiReaction emoji="🎉" count={manyUsers.length} users={manyUsers} />
      </TranslationProvider>
    );

    await user.hover(screen.getByRole("button", { name: "Add reaction: 🎉 (7)" }));
    expect(await screen.findByText("🎉: Ann, Ben, Cal, Dee, Eve and 2 more")).toBeDefined();

    rerender(
      <TranslationProvider>
        <EmojiReaction emoji="🚀" count={0} users={[]} />
      </TranslationProvider>
    );

    await user.hover(screen.getByRole("button", { name: "Add reaction: 🚀" }));
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});
