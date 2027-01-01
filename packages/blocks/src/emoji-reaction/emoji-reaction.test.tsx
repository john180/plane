/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { TranslationProvider, setLanguage } from "@plane/i18n";
import { EmojiReaction } from "./emoji-reaction";

describe("EmojiReaction tooltip", () => {
  afterEach(async () => {
    await act(async () => {
      await setLanguage("en");
    });
  });

  // Callers pass the emoji already converted from its stored code (e.g. "128077" -> "👍").
  it("shows the emoji next to the users who reacted", async () => {
    const user = userEvent.setup();
    render(
      <TranslationProvider>
        <EmojiReaction emoji="👍" count={2} users={["Alice", "Bob"]} />
      </TranslationProvider>
    );

    await user.hover(screen.getByRole("button", { name: /👍/ }));

    expect(await screen.findByText("👍: Alice, Bob")).toBeDefined();
  });

  it("keeps the emoji when the user list is truncated", async () => {
    const user = userEvent.setup();
    const users = ["Ann", "Ben", "Cal", "Dee", "Eve", "Fay", "Gus"];
    render(
      <TranslationProvider>
        <EmojiReaction emoji="🎉" count={users.length} users={users} />
      </TranslationProvider>
    );

    await user.hover(screen.getByRole("button", { name: /🎉/ }));

    expect(await screen.findByText("🎉: Ann, Ben, Cal, Dee, Eve and 2 more")).toBeDefined();
  });

  it("uses localized Chinese punctuation in zh-CN while preserving Chinese and English user names verbatim", async () => {
    const user = userEvent.setup();
    await act(async () => {
      await setLanguage("zh-CN");
    });

    render(
      <TranslationProvider>
        <EmojiReaction emoji="👍" count={2} users={["张三", "Alice"]} />
      </TranslationProvider>
    );

    await user.hover(screen.getByRole("button", { name: /👍/ }));

    expect(await screen.findByText("👍：张三、Alice")).toBeDefined();
  });

  it("uses localized Chinese punctuation for truncated user lists in zh-CN while preserving mixed user names", async () => {
    const user = userEvent.setup();
    await act(async () => {
      await setLanguage("zh-CN");
    });

    const users = ["张三", "李四", "王五", "Alice", "Bob", "赵六", "Grace"];
    render(
      <TranslationProvider>
        <EmojiReaction emoji="🎉" count={users.length} users={users} />
      </TranslationProvider>
    );

    await user.hover(screen.getByRole("button", { name: /🎉/ }));

    expect(await screen.findByText("🎉：张三、李四、王五、Alice、Bob，另有 2 人")).toBeDefined();
  });

  it("keeps half-width English punctuation and verbatim Chinese/English user names in en and updates live on language switch", async () => {
    const user = userEvent.setup();
    render(
      <TranslationProvider>
        <EmojiReaction emoji="👍" count={2} users={["张三", "Alice"]} />
      </TranslationProvider>
    );

    const button = screen.getByRole("button", { name: /👍/ });
    await user.hover(button);
    expect(await screen.findByText("👍: 张三, Alice")).toBeDefined();

    await act(async () => {
      await setLanguage("zh-CN");
    });
    expect(await screen.findByText("👍：张三、Alice")).toBeDefined();
  });

  it("renders no tooltip when nobody has reacted", async () => {
    const user = userEvent.setup();
    render(
      <TranslationProvider>
        <EmojiReaction emoji="👍" count={0} users={[]} />
      </TranslationProvider>
    );

    await user.hover(screen.getByRole("button", { name: /👍/ }));

    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});
