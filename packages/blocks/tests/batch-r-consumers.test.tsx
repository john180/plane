/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { ReactNode } from "react";
import { Menu } from "@base-ui/react/menu";
import { EUserPermissions } from "@plane/constants";
import { initPromise, setLanguage, TranslationProvider, useTranslation } from "@plane/i18n";
import type { IWorkspace, TIssue } from "@plane/types";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  formatCommentTimestampLabel,
  formatCommentTimestampTooltip,
  getCommentActionLabel,
} from "../../../apps/web/components/comments/card/display.helpers";
import { SingleProgressStats } from "../../../apps/web/components/core/sidebar/single-progress-stats";
import { SpreadsheetAttachmentColumn } from "../../../apps/web/components/issues/issue-layouts/spreadsheet/columns/attachment-column";
import { SpreadsheetLinkColumn } from "../../../apps/web/components/issues/issue-layouts/spreadsheet/columns/link-column";
import SidebarDropdownItem from "../../../apps/web/components/workspace/sidebar/dropdown-item";
import { ActivityCommentCard, ActivityCommentHeader } from "../src/activity/comment-card";
import { ActivityTimelineTimestamp } from "../src/activity/timeline";

const MockLink = vi.hoisted(() => ({ href, children, ...rest }: { href: string; children?: ReactNode }) => (
  <a href={href} {...rest}>
    {children}
  </a>
));

vi.mock("next/link", () => ({
  default: MockLink,
}));

describe("Batch R real consumer rendering and live language switching", () => {
  beforeAll(async () => {
    await initPromise;
  });

  afterEach(async () => {
    await setLanguage("en");
  });

  it("renders SingleProgressStats without Infinity when total is 0 and updates live across en -> zh-CN -> en", async () => {
    await setLanguage("en");
    const { container, rerender } = render(
      <TranslationProvider>
        <SingleProgressStats title="Sprint Alpha" completed={5} total={0} />
      </TranslationProvider>
    );

    expect(container.textContent).toContain("0% of 0");
    expect(container.textContent).not.toContain("Infinity");

    await act(async () => {
      await setLanguage("zh-CN");
    });

    expect(container.textContent).toContain("0%（共 0）");
    expect(container.textContent).not.toContain("Infinity");

    rerender(
      <TranslationProvider>
        <SingleProgressStats title="Sprint Alpha" completed={3} total={10} />
      </TranslationProvider>
    );
    expect(container.textContent).toContain("30%（共 10）");

    await act(async () => {
      await setLanguage("en");
    });
    expect(container.textContent).toContain("30% of 10");
  });

  it("renders SpreadsheetAttachmentColumn and SpreadsheetLinkColumn for missing, 0, 1, and 2 across en -> zh-CN -> en", async () => {
    await setLanguage("en");
    const issues = [
      { id: "missing" } as TIssue,
      { id: "zero", attachment_count: 0, link_count: 0 } as TIssue,
      { id: "one", attachment_count: 1, link_count: 1 } as TIssue,
      { id: "two", attachment_count: 2, link_count: 2 } as TIssue,
    ];

    const { container } = render(
      <TranslationProvider>
        <div>
          {issues.map((issue) => (
            <div key={issue.id} data-testid={`row-${issue.id}`}>
              <SpreadsheetAttachmentColumn issue={issue} />
              <SpreadsheetLinkColumn issue={issue} />
            </div>
          ))}
        </div>
      </TranslationProvider>
    );

    expect(screen.getByTestId("row-missing").textContent).toContain("0 attachments");
    expect(screen.getByTestId("row-missing").textContent).toContain("0 links");
    expect(screen.getByTestId("row-zero").textContent).toContain("0 attachments");
    expect(screen.getByTestId("row-zero").textContent).toContain("0 links");
    expect(screen.getByTestId("row-one").textContent).toContain("1 attachment");
    expect(screen.getByTestId("row-one").textContent).not.toContain("1 attachments");
    expect(screen.getByTestId("row-one").textContent).toContain("1 link");
    expect(screen.getByTestId("row-one").textContent).not.toContain("1 links");
    expect(screen.getByTestId("row-two").textContent).toContain("2 attachments");
    expect(screen.getByTestId("row-two").textContent).toContain("2 links");

    await act(async () => {
      await setLanguage("zh-CN");
    });

    expect(screen.getByTestId("row-missing").textContent).toContain("0 个附件");
    expect(screen.getByTestId("row-missing").textContent).toContain("0 个链接");
    expect(screen.getByTestId("row-zero").textContent).toContain("0 个附件");
    expect(screen.getByTestId("row-zero").textContent).toContain("0 个链接");
    expect(screen.getByTestId("row-one").textContent).toContain("1 个附件");
    expect(screen.getByTestId("row-one").textContent).toContain("1 个链接");
    expect(screen.getByTestId("row-two").textContent).toContain("2 个附件");
    expect(screen.getByTestId("row-two").textContent).toContain("2 个链接");
    expect(container.textContent).not.toMatch(/\battachment|\blink/i);

    await act(async () => {
      await setLanguage("en");
    });

    expect(screen.getByTestId("row-one").textContent).toContain("1 attachment");
    expect(screen.getByTestId("row-two").textContent).toContain("2 links");
  });

  it("renders SidebarDropdownItem localized roles with unknown-role guest fallback while preserving workspace name and role gating", async () => {
    await setLanguage("en");
    const makeWorkspace = (id: string, name: string, role: number): IWorkspace =>
      ({
        id,
        name,
        slug: id,
        role,
        total_members: 3,
        logo_url: "",
      }) as IWorkspace;

    const adminWorkspace = makeWorkspace("ws-admin", "Acme Core", EUserPermissions.ADMIN);
    const memberWorkspace = makeWorkspace("ws-member", "Beta Team", EUserPermissions.MEMBER);
    const unknownWorkspace = makeWorkspace("ws-unknown", "External Lab", 999);

    render(
      <TranslationProvider>
        <Menu.Root open>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <SidebarDropdownItem
                  workspace={adminWorkspace}
                  activeWorkspace={adminWorkspace}
                  handleItemClick={vi.fn()}
                  handleWorkspaceNavigation={vi.fn()}
                  handleClose={vi.fn()}
                />
                <SidebarDropdownItem
                  workspace={memberWorkspace}
                  activeWorkspace={adminWorkspace}
                  handleItemClick={vi.fn()}
                  handleWorkspaceNavigation={vi.fn()}
                  handleClose={vi.fn()}
                />
                <SidebarDropdownItem
                  workspace={unknownWorkspace}
                  activeWorkspace={adminWorkspace}
                  handleItemClick={vi.fn()}
                  handleWorkspaceNavigation={vi.fn()}
                  handleClose={vi.fn()}
                />
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </TranslationProvider>
    );

    expect(screen.getByText("Acme Core")).toBeTruthy();
    expect(screen.getByText("Beta Team")).toBeTruthy();
    expect(screen.getByText("External Lab")).toBeTruthy();
    expect(screen.getByText("Admin")).toBeTruthy();
    expect(screen.getByText("Member")).toBeTruthy();
    expect(screen.getByText("Guest")).toBeTruthy();
    // Active admin workspace retains settings + invite action links gated by numeric backend role
    expect(screen.getByText("Settings")).toBeTruthy();

    await act(async () => {
      await setLanguage("zh-CN");
    });

    expect(screen.getByText("Acme Core")).toBeTruthy();
    expect(screen.getByText("Beta Team")).toBeTruthy();
    expect(screen.getByText("External Lab")).toBeTruthy();
    expect(screen.getByText("管理员")).toBeTruthy();
    expect(screen.getByText("成员")).toBeTruthy();
    expect(screen.getByText("访客")).toBeTruthy();
    expect(screen.queryByText("Admin")).toBeNull();
    expect(screen.queryByText("Member")).toBeNull();
    expect(screen.queryByText("Guest")).toBeNull();

    await act(async () => {
      await setLanguage("en");
    });

    expect(screen.getByText("Admin")).toBeTruthy();
    expect(screen.getByText("Member")).toBeTruthy();
    expect(screen.getByText("Guest")).toBeTruthy();
  });

  it("renders ActivityCommentCard using production display.helpers.ts functions across en -> zh-CN -> en", async () => {
    const createdAt = "2026-03-15T14:30:00.000Z";
    const editedAt = "2026-03-15T15:00:00.000Z";

    function ProductionCommentHeaderCard() {
      const { t, currentLocale } = useTranslation();
      const tooltip = formatCommentTimestampTooltip(createdAt, t, currentLocale);
      const label = formatCommentTimestampLabel(createdAt, editedAt, t, currentLocale);

      return (
        <ActivityCommentCard
          id="prod-comment-card"
          avatar={<span data-testid="avatar" />}
          header={
            <ActivityCommentHeader
              author="张测试"
              action={getCommentActionLabel(t)}
              timestamp={
                <span data-testid="comment-timestamp" data-tooltip={tooltip}>
                  <ActivityTimelineTimestamp tooltip={tooltip}>{label}</ActivityTimelineTimestamp>
                </span>
              }
            />
          }
        >
          <p>真实评论内容</p>
        </ActivityCommentCard>
      );
    }

    await setLanguage("en");
    const { container } = render(
      <TranslationProvider>
        <ProductionCommentHeaderCard />
      </TranslationProvider>
    );

    expect(screen.getByText("commented")).toBeTruthy();
    expect(screen.getByTestId("comment-timestamp").getAttribute("data-tooltip")).toMatch(/Mar 15, 2026 at \d{2}:\d{2}/);
    expect(container.textContent).toContain("(edited)");

    await act(async () => {
      await setLanguage("zh-CN");
    });

    expect(screen.getByText("发表了评论")).toBeTruthy();
    expect(screen.queryByText("commented")).toBeNull();
    expect(screen.getByTestId("comment-timestamp").getAttribute("data-tooltip")).toMatch(/2026年3月15日 \d{2}:\d{2}/);
    expect(container.textContent).toContain("（已编辑）");
    expect(container.textContent).not.toContain("(edited)");

    await act(async () => {
      await setLanguage("en");
    });

    expect(screen.getByText("commented")).toBeTruthy();
    expect(screen.queryByText("发表了评论")).toBeNull();
    expect(screen.getByTestId("comment-timestamp").getAttribute("data-tooltip")).toMatch(/Mar 15, 2026 at \d{2}:\d{2}/);
    expect(container.textContent).toContain("(edited)");
  });
});
