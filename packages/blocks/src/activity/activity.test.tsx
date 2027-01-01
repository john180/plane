/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { act, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TranslationProvider, setLanguage, useTranslation } from "@plane/i18n";
import { calculateTimeAgo, renderFormattedDate, renderFormattedTime } from "@plane/utils";
import { ActivityCommentCard, ActivityCommentHeader } from "./comment-card";
import { ActivityTimelineItem, ActivityTimelineTimestamp } from "./timeline";

describe("ActivityTimelineItem", () => {
  it("renders actor, message and time on one line with the rail", () => {
    const { container } = render(
      <ActivityTimelineItem
        id="activity-1"
        icon={<svg data-testid="glyph" />}
        actor="Amanda"
        timestamp={<ActivityTimelineTimestamp tooltip="Oct 28, 2026">2 hours ago</ActivityTimelineTimestamp>}
      >
        set the state to <strong>Done</strong>.
      </ActivityTimelineItem>
    );

    const item = container.querySelector("#activity-1");
    expect(item?.textContent).toContain("Amanda set the state to Done.");
    expect(item?.textContent).toContain("2 hours ago");
    expect(item?.className).toContain("pb-6");
    expect(item?.querySelector("[aria-hidden]")).toBeTruthy();
    expect(screen.getByTestId("glyph")).toBeTruthy();
  });

  it("drops the rail and spacing for the last entry", () => {
    const { container } = render(
      <ActivityTimelineItem id="activity-2" icon={<svg />} showConnector={false}>
        created the work item
      </ActivityTimelineItem>
    );

    const item = container.querySelector("#activity-2");
    expect(item?.className).not.toContain("pb-6");
    expect(item?.querySelector(".left-\\[13px\\]")).toBeNull();
  });
});

describe("ActivityCommentCard", () => {
  it("lays out avatar, header, body and footer", () => {
    render(
      <ActivityCommentCard
        id="comment-card"
        avatar={<span data-testid="avatar" />}
        header={
          <ActivityCommentHeader
            author="Ethan"
            action="commented"
            timestamp={<ActivityTimelineTimestamp>1 day ago</ActivityTimelineTimestamp>}
            actions={<button type="button">Options</button>}
          />
        }
        footer={<span>reactions</span>}
      >
        <p>Looks good</p>
      </ActivityCommentCard>
    );

    expect(screen.getByTestId("avatar")).toBeTruthy();
    expect(screen.getByText("Ethan")).toBeTruthy();
    expect(screen.getByText("commented")).toBeTruthy();
    expect(screen.getByText("1 day ago")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Options" })).toBeTruthy();
    expect(screen.getByText("Looks good")).toBeTruthy();
    expect(screen.getByText("reactions")).toBeTruthy();
  });

  it("marks a highlighted comment with an accent border", () => {
    const { container } = render(
      <ActivityCommentCard id="highlighted" avatar={null} header={null} highlighted>
        body
      </ActivityCommentCard>
    );
    expect(container.querySelectorAll(".border-accent-strong").length).toBeGreaterThan(0);
  });

  it("refreshes localized comment action and edited timestamp across en -> zh-CN -> en", async () => {
    const createdAt = "2026-03-15T14:30:00.000Z";

    function LocalizedCommentCard() {
      const { t, currentLocale } = useTranslation();
      const date = renderFormattedDate(createdAt, undefined, currentLocale) ?? "";
      const time = renderFormattedTime(createdAt, "24-hour", currentLocale);
      const tooltip = t("shared_copy.comment.timestamp_tooltip", { date, time });
      const timeAgo = calculateTimeAgo(createdAt, currentLocale);
      const timestampLabel = t("shared_copy.comment.edited_time_ago", { timeAgo });

      return (
        <ActivityCommentCard
          id="localized-comment-card"
          avatar={<span data-testid="avatar" />}
          header={
            <ActivityCommentHeader
              author="张测试"
              action={t("work_item_activity.notification.commented")}
              timestamp={<ActivityTimelineTimestamp tooltip={tooltip}>{timestampLabel}</ActivityTimelineTimestamp>}
            />
          }
        >
          <p>测试评论内容</p>
        </ActivityCommentCard>
      );
    }

    await setLanguage("en");
    const { container } = render(
      <TranslationProvider>
        <LocalizedCommentCard />
      </TranslationProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("commented")).toBeTruthy();
    });
    expect(screen.getByText("张测试")).toBeTruthy();
    expect(container.textContent).toContain("(edited)");
    expect(container.textContent).toContain("ago");

    await act(async () => {
      await setLanguage("zh-CN");
    });

    await waitFor(() => {
      expect(screen.getByText("发表了评论")).toBeTruthy();
    });
    expect(screen.queryByText("commented")).toBeNull();
    expect(screen.getByText("张测试")).toBeTruthy();
    expect(container.textContent).toContain("（已编辑）");
    expect(container.textContent).not.toContain("(edited)");
    expect(container.textContent).toContain("前");

    await act(async () => {
      await setLanguage("en");
    });

    await waitFor(() => {
      expect(screen.getByText("commented")).toBeTruthy();
    });
    expect(screen.queryByText("发表了评论")).toBeNull();
    expect(container.textContent).toContain("(edited)");
  });
});
