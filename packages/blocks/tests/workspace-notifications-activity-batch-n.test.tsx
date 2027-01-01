/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { initPromise, setLanguage, TranslationProvider } from "@plane/i18n";
import { EInboxIssueSource } from "@plane/types";
import type { IIntakeState, IState, TIssueActivity, TNotification } from "@plane/types";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { IssueDefaultActivity } from "../../../apps/web/components/issues/issue-detail/issue-activity/activity/actions/default";
import { NotificationContent } from "../../../apps/web/components/workspace-notifications/sidebar/notification-card/content";
import { StoreContext } from "../../../apps/web/lib/store-context";
import type { RootStore } from "../../../apps/web/store/root.store";

const mockActivities = vi.hoisted(() => new Map<string, Partial<TIssueActivity>>());

vi.mock("@/components/editor/lite-text", () => ({
  LiteTextEditor: ({ initialValue }: { initialValue?: string }) => (
    <div data-testid="mock-lite-text-editor">{initialValue}</div>
  ),
}));

vi.mock("@/hooks/store/use-issue-detail", () => ({
  useIssueDetail: () => ({
    activity: {
      getActivityById: (id: string) => mockActivities.get(id),
    },
  }),
}));

vi.mock("@/components/issues/issue-detail/issue-activity/activity/actions/", () => ({
  IssueActivityBlockComponent: ({ children }: { children?: ReactNode }) => (
    <div data-testid="mock-activity-block">{children}</div>
  ),
}));

type TActivityOverrides = {
  field?: string | undefined;
  verb?: string;
  new_value?: string | undefined;
  old_value?: string | undefined;
  new_identifier?: string | null;
  old_identifier?: string | null;
};

const makeState = (overrides: Partial<IState> = {}): IState => ({
  id: "state-todo",
  name: "Todo",
  color: "#60646C",
  group: "unstarted",
  default: false,
  description: "",
  sequence: 25000,
  order: 0,
  project_id: "proj-1",
  workspace_id: "ws-1",
  default_state_key: "todo",
  ...overrides,
});

const makeIntakeState = (overrides: Partial<IIntakeState> = {}): IIntakeState => ({
  id: "state-triage",
  name: "Triage",
  color: "#60646C",
  group: "triage",
  default: false,
  description: "",
  sequence: 10000,
  project_id: "proj-1",
  workspace_id: "ws-1",
  default_state_key: "triage",
  ...overrides,
});

const createNotification = (
  activityOverrides: TActivityOverrides,
  options?: {
    actorDisplayName?: string;
    actorFirstName?: string;
    isBot?: boolean;
    omitActor?: boolean;
  }
): TNotification =>
  ({
    id: "notif-1",
    triggered_by_details: options?.omitActor
      ? undefined
      : {
          display_name: options?.actorDisplayName ?? "林",
          first_name: options?.actorFirstName ?? "PlaneBot",
          is_bot: options?.isBot ?? false,
        },
    data: {
      issue: {
        id: "issue-1",
        identifier: "PROJ",
        sequence_id: 42,
        name: "Sample work item",
        state_name: "In Progress",
        state_group: "started",
      },
      issue_activity: {
        id: "act-1",
        actor: "user-1",
        issue_comment: "",
        verb: (activityOverrides.verb ?? "updated") as "created" | "updated" | "deleted",
        field: activityOverrides.field,
        new_value: activityOverrides.new_value,
        old_value: activityOverrides.old_value,
        ...(activityOverrides.new_identifier !== undefined ? { new_identifier: activityOverrides.new_identifier } : {}),
        ...(activityOverrides.old_identifier !== undefined ? { old_identifier: activityOverrides.old_identifier } : {}),
      },
    },
  }) as unknown as TNotification;

const renderNotification = (notification: TNotification, props?: { renderCommentBox?: boolean; isUnread?: boolean }) =>
  render(
    <TranslationProvider>
      <div data-testid="notification-root">
        <NotificationContent
          notification={notification}
          workspaceId="ws-1"
          workspaceSlug="ws-slug"
          projectId="proj-1"
          renderCommentBox={props?.renderCommentBox ?? false}
          isUnread={props?.isUnread ?? false}
        />
      </div>
    </TranslationProvider>
  );

describe("Batch N NotificationContent whole-sentence rendering", () => {
  beforeAll(async () => {
    await initPromise;
  });

  afterEach(async () => {
    mockActivities.clear();
    await setLanguage("en");
  });

  it("fixes all reproduced bugs (comment period, attachment, None field, relates_to) across en -> zh-CN -> en", async () => {
    await setLanguage("zh-CN");

    const { rerender } = renderNotification(
      createNotification({
        field: "comment",
        verb: "created",
        new_value: "<p>好的，马上处理！</p>",
      })
    );
    expect(screen.getByTestId("notification-root").textContent).toBe("林 评论了：好的，马上处理！");
    expect(screen.getByTestId("notification-root").textContent).not.toMatch(/\.$/);

    await act(async () => {
      await setLanguage("en");
    });
    expect(screen.getByTestId("notification-root").textContent).toBe("林 commented: 好的，马上处理！");

    await act(async () => {
      await setLanguage("zh-CN");
    });

    // attachment/created
    rerender(
      <TranslationProvider>
        <div data-testid="notification-root">
          <NotificationContent
            notification={createNotification({ field: "attachment", verb: "created", new_value: "uploads/spec.pdf" })}
            workspaceId="ws-1"
            workspaceSlug="ws-slug"
            projectId="proj-1"
          />
        </div>
      </TranslationProvider>
    );
    expect(screen.getByTestId("notification-root").textContent).toBe("林 为此工作项上传了新附件。");

    await act(async () => {
      await setLanguage("en");
    });
    expect(screen.getByTestId("notification-root").textContent).toBe("林 uploaded a new attachment to the work item.");

    // field: "None" (Python str(None) from create_issue_activity)
    rerender(
      <TranslationProvider>
        <div data-testid="notification-root">
          <NotificationContent
            notification={createNotification({ field: "None", verb: "created", new_value: "None", old_value: "None" })}
            workspaceId="ws-1"
            workspaceSlug="ws-slug"
            projectId="proj-1"
          />
        </div>
      </TranslationProvider>
    );
    expect(screen.getByTestId("notification-root").textContent).toBe(
      "林 created the work item and assigned it to you."
    );

    await act(async () => {
      await setLanguage("zh-CN");
    });
    expect(screen.getByTestId("notification-root").textContent).toBe("林 创建了此工作项并将其分配给了您。");

    // relates_to/created with target and without target
    rerender(
      <TranslationProvider>
        <div data-testid="notification-root">
          <NotificationContent
            notification={createNotification({
              field: "relates_to",
              verb: "created",
              new_value: "PROJ-99",
              old_value: "",
            })}
            workspaceId="ws-1"
            workspaceSlug="ws-slug"
            projectId="proj-1"
          />
        </div>
      </TranslationProvider>
    );
    expect(screen.getByTestId("notification-root").textContent).toBe("林 将此工作项标记为与 PROJ-99 关联。");

    await act(async () => {
      await setLanguage("en");
    });
    expect(screen.getByTestId("notification-root").textContent).toBe("林 marked this work item as related to PROJ-99.");
    expect(screen.getByTestId("notification-root").textContent).not.toContain("to to");

    // relates_to/created without target (no dangling connector or empty value)
    rerender(
      <TranslationProvider>
        <div data-testid="notification-root">
          <NotificationContent
            notification={createNotification({
              field: "relates_to",
              verb: "created",
              new_value: "None",
              old_value: "",
            })}
            workspaceId="ws-1"
            workspaceSlug="ws-slug"
            projectId="proj-1"
          />
        </div>
      </TranslationProvider>
    );
    expect(screen.getByTestId("notification-root").textContent).toBe("林 added a related work item.");

    await act(async () => {
      await setLanguage("zh-CN");
    });
    expect(screen.getByTestId("notification-root").textContent).toBe("林 添加了关联工作项。");
  });

  it("renders rich text comment box without dangling punctuation and handles comment update/delete/empty", async () => {
    await setLanguage("zh-CN");
    const { rerender } = renderNotification(
      createNotification({
        field: "comment",
        verb: "created",
        new_value: "<p>详细内容</p>",
      }),
      { renderCommentBox: true, isUnread: true }
    );

    const root = screen.getByTestId("notification-root");
    expect(screen.getByTestId("mock-lite-text-editor").textContent).toBe("<p>详细内容</p>");
    expect(root.textContent).toBe("林 发表了评论<p>详细内容</p>");
    expect(root.textContent).not.toContain(".");
    expect(root.textContent).not.toContain("。");

    await act(async () => {
      await setLanguage("en");
    });
    expect(root.textContent).toBe("林 commented<p>详细内容</p>");
    expect(root.textContent).not.toContain(".");

    // comment deleted should NOT render LiteTextEditor
    rerender(
      <TranslationProvider>
        <div data-testid="notification-root">
          <NotificationContent
            notification={createNotification({ field: "comment", verb: "deleted", new_value: "None" })}
            workspaceId="ws-1"
            workspaceSlug="ws-slug"
            projectId="proj-1"
            renderCommentBox
          />
        </div>
      </TranslationProvider>
    );
    expect(screen.queryByTestId("mock-lite-text-editor")).toBeNull();
    expect(root.textContent).toBe("林 deleted a comment.");

    await act(async () => {
      await setLanguage("zh-CN");
    });
    expect(root.textContent).toBe("林 删除了评论。");

    // empty inline comment falls back cleanly
    rerender(
      <TranslationProvider>
        <div data-testid="notification-root">
          <NotificationContent
            notification={createNotification({ field: "comment", verb: "updated", new_value: "<p>   </p>" })}
            workspaceId="ws-1"
            workspaceSlug="ws-slug"
            projectId="proj-1"
          />
        </div>
      </TranslationProvider>
    );
    expect(root.textContent).toBe("林 更新了评论。");
  });

  it("covers relations, assignees, labels, dates, estimates, archive, state, priority, links, cycles, modules, intake, and fallbacks", async () => {
    const cases: Array<{
      name: string;
      activity: TActivityOverrides;
      en: string;
      zh: string;
    }> = [
      {
        name: "blocking added",
        activity: { field: "blocking", verb: "updated", new_value: "PROJ-12", old_value: "" },
        en: "林 marked this work item as blocking PROJ-12.",
        zh: "林 将此工作项标记为正在阻塞 PROJ-12。",
      },
      {
        name: "blocking deleted",
        activity: { field: "blocking", verb: "deleted", new_value: "", old_value: "PROJ-12" },
        en: "林 unmarked this work item as blocking PROJ-12.",
        zh: "林 解除了此工作项对 PROJ-12 的阻塞关系。",
      },
      {
        name: "blocked_by added",
        activity: { field: "blocked_by", verb: "updated", new_value: "PROJ-15", old_value: "" },
        en: "林 marked this work item as blocked by PROJ-15.",
        zh: "林 将此工作项标记为被 PROJ-15 阻塞。",
      },
      {
        name: "blocked_by deleted without target",
        activity: { field: "blocked_by", verb: "deleted", new_value: "", old_value: "None" },
        en: "林 removed a blocked-by relation.",
        zh: "林 移除了被阻塞关系。",
      },
      {
        name: "duplicate added via updated verb",
        activity: { field: "duplicate", verb: "updated", new_value: "PROJ-8", old_value: "" },
        en: "林 marked this work item as a duplicate of PROJ-8.",
        zh: "林 将此工作项标记为 PROJ-8 的重复项。",
      },
      {
        name: "duplicate deleted",
        activity: { field: "duplicate", verb: "deleted", new_value: "", old_value: "PROJ-8" },
        en: "林 removed this work item as a duplicate of PROJ-8.",
        zh: "林 移除了此工作项与 PROJ-8 的重复关系。",
      },
      {
        name: "assignee added",
        activity: { field: "assignees", verb: "updated", new_value: "Alex", old_value: "" },
        en: "林 added assignee Alex.",
        zh: "林 添加了负责人 Alex。",
      },
      {
        name: "assignee removed",
        activity: { field: "assignees", verb: "updated", new_value: "", old_value: "Alex" },
        en: "林 removed assignee Alex.",
        zh: "林 移除了负责人 Alex。",
      },
      {
        name: "label added",
        activity: { field: "labels", verb: "updated", new_value: "Bug", old_value: "" },
        en: "林 added label Bug.",
        zh: "林 添加了标签 Bug。",
      },
      {
        name: "label removed without value",
        activity: { field: "labels", verb: "updated", new_value: "", old_value: "" },
        en: "林 removed a label.",
        zh: "林 移除了标签。",
      },
      {
        name: "start_date set",
        activity: { field: "start_date", verb: "updated", new_value: "2027-01-02", old_value: "" },
        en: "林 set the start date to Jan 2, 2027.",
        zh: "林 将开始日期设置为 2027年1月2日。",
      },
      {
        name: "start_date removed",
        activity: { field: "start_date", verb: "updated", new_value: "", old_value: "2027-01-02" },
        en: "林 removed the start date.",
        zh: "林 移除了开始日期。",
      },
      {
        name: "target_date set",
        activity: { field: "target_date", verb: "updated", new_value: "2027-02-15", old_value: "" },
        en: "林 set the due date to Feb 15, 2027.",
        zh: "林 将截止日期设置为 2027年2月15日。",
      },
      {
        name: "target_date removed with Python None",
        activity: { field: "target_date", verb: "updated", new_value: "None", old_value: "2027-02-15" },
        en: "林 removed the due date.",
        zh: "林 移除了截止日期。",
      },
      {
        name: "parent set",
        activity: { field: "parent", verb: "updated", new_value: "PROJ-1", old_value: "" },
        en: "林 set the parent to PROJ-1.",
        zh: "林 将父工作项设置为 PROJ-1。",
      },
      {
        name: "parent removed",
        activity: { field: "parent", verb: "updated", new_value: "", old_value: "PROJ-1" },
        en: "林 removed the parent PROJ-1.",
        zh: "林 移除了父工作项 PROJ-1。",
      },
      {
        name: "state set",
        activity: { field: "state", verb: "updated", new_value: "In Review", new_identifier: "state-uuid-1" },
        en: "林 set the state to In Review.",
        zh: "林 将状态设置为 In Review。",
      },
      {
        name: "state cleared (Python None with null identifier)",
        activity: { field: "state", verb: "updated", new_value: "None", new_identifier: null },
        en: "林 cleared the state.",
        zh: "林 清空了状态。",
      },
      {
        name: "priority urgent",
        activity: { field: "priority", verb: "updated", new_value: "urgent" },
        en: "林 set the priority to Urgent.",
        zh: "林 将优先级设置为 紧急。",
      },
      {
        name: "priority None",
        activity: { field: "priority", verb: "updated", new_value: "None" },
        en: "林 set the priority to None.",
        zh: "林 将优先级设置为 无。",
      },
      {
        name: "estimate_time set",
        activity: { field: "estimate_time", verb: "updated", new_value: "90", old_value: "" },
        en: "林 set the estimate time to 1h 30m.",
        zh: "林 将估算工时设置为 1 小时 30 分钟。",
      },
      {
        name: "estimate_time removed with old value",
        activity: { field: "estimate_time", verb: "removed", new_value: "None", old_value: "60" },
        en: "林 removed the estimate time 1h.",
        zh: "林 移除了估算工时 1 小时。",
      },
      {
        name: "estimate_point removed",
        activity: { field: "estimate_point", verb: "removed", new_value: "None", old_value: "5" },
        en: "林 removed the estimate point 5.",
        zh: "林 移除了估算点数 5。",
      },
      {
        name: "estimate_categories set",
        activity: { field: "estimate_categories", verb: "updated", new_value: "XL", old_value: "" },
        en: "林 set the estimate point to XL.",
        zh: "林 将估算点数设置为 XL。",
      },
      {
        name: "archived_at archived",
        activity: { field: "archived_at", verb: "updated", new_value: "manual_archive" },
        en: "林 archived the work item.",
        zh: "林 归档了此工作项。",
      },
      {
        name: "archived_at restored",
        activity: { field: "archived_at", verb: "updated", new_value: "restore" },
        en: "林 restored the work item.",
        zh: "林 恢复了此工作项。",
      },
      {
        name: "attachment deleted",
        activity: { field: "attachment", verb: "deleted", new_value: "None" },
        en: "林 removed an attachment from the work item.",
        zh: "林 从此工作项移除了附件。",
      },
      {
        name: "link deleted with URL",
        activity: { field: "link", verb: "deleted", new_value: "", old_value: "https://example.com" },
        en: "林 removed link https://example.com.",
        zh: "林 移除了链接 https://example.com。",
      },
      {
        name: "cycles created",
        activity: { field: "cycles", verb: "created", new_value: "Sprint 1", old_value: "" },
        en: "林 added this work item to cycle Sprint 1.",
        zh: "林 将此工作项添加到周期 Sprint 1。",
      },
      {
        name: "modules deleted",
        activity: { field: "modules", verb: "deleted", new_value: "", old_value: "Auth" },
        en: "林 removed this work item from module Auth.",
        zh: "林 将此工作项从模块 Auth 中移除。",
      },
      {
        name: "intake status localized",
        activity: { field: "intake", verb: "1", new_value: "Accepted" },
        en: "林 updated the Intake status to Accepted.",
        zh: "林 将 Intake 状态更新为 已接受。",
      },
      {
        name: "issue deleted",
        activity: { field: "issue", verb: "deleted", new_value: "None" },
        en: "林 deleted the work item.",
        zh: "林 删除了此工作项。",
      },
      {
        name: "unknown field fallback updated",
        activity: { field: "custom_unknown_prop", verb: "updated", new_value: "v2" },
        en: "林 updated field to v2.",
        zh: "林 将字段更新为 v2。",
      },
      {
        name: "unknown field fallback deleted",
        activity: { field: "custom_unknown_prop", verb: "deleted", new_value: "None" },
        en: "林 deleted field.",
        zh: "林 删除了字段。",
      },
    ];

    await setLanguage("en");
    render(
      <TranslationProvider>
        <div>
          {cases.map((testCase) => (
            <div key={testCase.name} data-testid={`case-${testCase.name}`}>
              <NotificationContent
                notification={createNotification(testCase.activity)}
                workspaceId="ws-1"
                workspaceSlug="ws-slug"
                projectId="proj-1"
              />
            </div>
          ))}
        </div>
      </TranslationProvider>
    );

    for (const testCase of cases) {
      expect(screen.getByTestId(`case-${testCase.name}`).textContent, `en: ${testCase.name}`).toBe(testCase.en);
    }

    await act(async () => {
      await setLanguage("zh-CN");
    });
    for (const testCase of cases) {
      expect(screen.getByTestId(`case-${testCase.name}`).textContent, `zh-CN: ${testCase.name}`).toBe(testCase.zh);
    }

    await act(async () => {
      await setLanguage("en");
    });
    for (const testCase of cases) {
      expect(screen.getByTestId(`case-${testCase.name}`).textContent, `roundtrip en: ${testCase.name}`).toBe(
        testCase.en
      );
    }
  });

  it("preserves genuine user text (None, braces, slot tokens, newlines, truncation) without executing or injecting HTML", async () => {
    await setLanguage("zh-CN");

    // 1. Genuine title literally named "None"
    const { rerender, container } = renderNotification(
      createNotification({
        field: "name",
        verb: "updated",
        new_value: "None",
      })
    );
    expect(screen.getByTestId("notification-root").textContent).toBe("林 将标题设置为 None。");

    // 2. Genuine custom state literally named "None" (with real UUID new_identifier)
    rerender(
      <TranslationProvider>
        <div data-testid="notification-root">
          <NotificationContent
            notification={createNotification({
              field: "state",
              verb: "updated",
              new_value: "None",
              new_identifier: "11111111-1111-1111-1111-111111111111",
            })}
            workspaceId="ws-1"
            workspaceSlug="ws-slug"
            projectId="proj-1"
          />
        </div>
      </TranslationProvider>
    );
    expect(screen.getByTestId("notification-root").textContent).toBe("林 将状态设置为 None。");

    // 3. Curly braces, ICU syntax, slot tokens, newlines, and HTML tags in user title
    const trickyText = "{actor} {{value}} [[SLOT:actor]]\n<script>alert(1)</script><img src=x onerror=alert(1)>";
    rerender(
      <TranslationProvider>
        <div data-testid="notification-root">
          <NotificationContent
            notification={createNotification({
              field: "name",
              verb: "updated",
              new_value: trickyText,
            })}
            workspaceId="ws-1"
            workspaceSlug="ws-slug"
            projectId="proj-1"
          />
        </div>
      </TranslationProvider>
    );
    expect(screen.getByTestId("notification-root").textContent).toBe(`林 将标题设置为 ${trickyText}。`);
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();

    // 4. Long HTML comment truncation and mention replacement without trailing period
    const longComment = `<p><mention-component label="@Alex"></mention-component> ${"A".repeat(70)}</p>`;
    rerender(
      <TranslationProvider>
        <div data-testid="notification-root">
          <NotificationContent
            notification={createNotification({
              field: "comment",
              verb: "created",
              new_value: longComment,
            })}
            workspaceId="ws-1"
            workspaceSlug="ws-slug"
            projectId="proj-1"
          />
        </div>
      </TranslationProvider>
    );
    const commentText = screen.getByTestId("notification-root").textContent ?? "";
    expect(commentText).toContain("林 评论了：@Alex ");
    expect(commentText.endsWith("...")).toBe(true);
    expect(commentText.endsWith("....")).toBe(false);

    // 5. Missing actor should not leave leading whitespace
    rerender(
      <TranslationProvider>
        <div data-testid="notification-root">
          <NotificationContent
            notification={createNotification(
              { field: "archived_at", verb: "updated", new_value: "archive" },
              { omitActor: true }
            )}
            workspaceId="ws-1"
            workspaceSlug="ws-slug"
            projectId="proj-1"
          />
        </div>
      </TranslationProvider>
    );
    expect(screen.getByTestId("notification-root").textContent).toBe("归档了此工作项。");
  });

  it("localizes trusted default and intake states via StateStore, reacts to cache and locale updates without fetching, and protects custom or unverified states", async () => {
    const stateMap = new Map<string, IState>();
    const intakeStateMap = new Map<string, IIntakeState>();
    const fetchProjectStatesSpy = vi.fn(async () => []);

    stateMap.set("state-todo", makeState());
    stateMap.set("state-custom", makeState({ id: "state-custom", name: "Todo", default_state_key: null }));
    stateMap.set(
      "state-other-proj",
      makeState({
        id: "state-other-proj",
        name: "Done",
        group: "completed",
        project_id: "proj-2",
        default_state_key: "done",
      })
    );
    intakeStateMap.set("state-triage", makeIntakeState());

    let triggerStoreUpdate: (() => void) | undefined;

    function StateNotificationHarness() {
      const [revision, setRevision] = useState(0);
      triggerStoreUpdate = () => setRevision((r) => r + 1);
      const mockRootStore = useMemo(
        () =>
          ({
            state: {
              getStateById: (stateId: string) => stateMap.get(stateId),
              getIntakeStateById: (stateId: string) => intakeStateMap.get(stateId),
              fetchProjectStates: fetchProjectStatesSpy,
            },
          }) as unknown as RootStore,
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [revision]
      );

      return (
        <StoreContext.Provider value={mockRootStore}>
          <TranslationProvider>
            <div data-testid="state-default-todo">
              <NotificationContent
                notification={createNotification({
                  field: "state",
                  verb: "updated",
                  new_value: "Todo",
                  new_identifier: "state-todo",
                })}
                workspaceId="ws-1"
                workspaceSlug="ws-slug"
                projectId="proj-1"
              />
            </div>
            <div data-testid="state-default-triage">
              <NotificationContent
                notification={createNotification({
                  field: "state",
                  verb: "updated",
                  new_value: "Triage",
                  new_identifier: "state-triage",
                })}
                workspaceId="ws-1"
                workspaceSlug="ws-slug"
                projectId="proj-1"
              />
            </div>
            <div data-testid="state-reactive-done">
              <NotificationContent
                notification={createNotification({
                  field: "state",
                  verb: "updated",
                  new_value: "Done",
                  new_identifier: "state-done",
                })}
                workspaceId="ws-1"
                workspaceSlug="ws-slug"
                projectId="proj-1"
              />
            </div>
            <div data-testid="state-custom-same-name">
              <NotificationContent
                notification={createNotification({
                  field: "state",
                  verb: "updated",
                  new_value: "Todo",
                  new_identifier: "state-custom",
                })}
                workspaceId="ws-1"
                workspaceSlug="ws-slug"
                projectId="proj-1"
              />
            </div>
            <div data-testid="state-cross-project">
              <NotificationContent
                notification={createNotification({
                  field: "state",
                  verb: "updated",
                  new_value: "Done",
                  new_identifier: "state-other-proj",
                })}
                workspaceId="ws-1"
                workspaceSlug="ws-slug"
                projectId="proj-1"
              />
            </div>
            <div data-testid="state-missing-identifier">
              <NotificationContent
                notification={createNotification({
                  field: "state",
                  verb: "updated",
                  new_value: "Done",
                  new_identifier: null,
                })}
                workspaceId="ws-1"
                workspaceSlug="ws-slug"
                projectId="proj-1"
              />
            </div>
          </TranslationProvider>
        </StoreContext.Provider>
      );
    }

    await setLanguage("zh-CN");
    render(<StateNotificationHarness />);

    // Trusted default states localize in zh-CN; uncached / custom / cross-project / missing-identifier preserve raw text
    expect(screen.getByTestId("state-default-todo").textContent).toBe("林 将状态设置为 未开始。");
    expect(screen.getByTestId("state-default-triage").textContent).toBe("林 将状态设置为 待分流。");
    expect(screen.getByTestId("state-reactive-done").textContent).toBe("林 将状态设置为 Done。");
    expect(screen.getByTestId("state-custom-same-name").textContent).toBe("林 将状态设置为 Todo。");
    expect(screen.getByTestId("state-cross-project").textContent).toBe("林 将状态设置为 Done。");
    expect(screen.getByTestId("state-missing-identifier").textContent).toBe("林 将状态设置为 Done。");

    // Reactively localizes once StateStore cache loads the matching default state (no extra fetch)
    await act(async () => {
      stateMap.set(
        "state-done",
        makeState({
          id: "state-done",
          name: "Done",
          group: "completed",
          default_state_key: "done",
        })
      );
      triggerStoreUpdate?.();
    });
    expect(screen.getByTestId("state-reactive-done").textContent).toBe("林 将状态设置为 已完成。");

    // Language switch zh-CN -> en -> zh-CN updates rendered sentences immediately
    await act(async () => {
      await setLanguage("en");
    });
    expect(screen.getByTestId("state-default-todo").textContent).toBe("林 set the state to Todo.");
    expect(screen.getByTestId("state-default-triage").textContent).toBe("林 set the state to Triage.");
    expect(screen.getByTestId("state-reactive-done").textContent).toBe("林 set the state to Done.");

    await act(async () => {
      await setLanguage("zh-CN");
    });
    expect(screen.getByTestId("state-default-todo").textContent).toBe("林 将状态设置为 未开始。");
    expect(screen.getByTestId("state-reactive-done").textContent).toBe("林 将状态设置为 已完成。");

    // Renaming the state in StateStore invalidates snapshot equality and falls back to raw historical text
    await act(async () => {
      stateMap.set(
        "state-done",
        makeState({
          id: "state-done",
          name: "Released",
          group: "completed",
          default_state_key: null,
        })
      );
      triggerStoreUpdate?.();
    });
    expect(screen.getByTestId("state-reactive-done").textContent).toBe("林 将状态设置为 Done。");
    expect(fetchProjectStatesSpy).not.toHaveBeenCalled();
  });
});

describe("Batch N IssueDefaultActivity source localization", () => {
  beforeAll(async () => {
    await initPromise;
  });

  afterEach(async () => {
    mockActivities.clear();
    await setLanguage("en");
  });

  it("localizes FORMS and EMAIL, preserves IN_APP branch, unknown integrations verbatim, and deleted verb across en -> zh-CN -> en", async () => {
    mockActivities.set("act-forms", {
      id: "act-forms",
      verb: "created",
      source_data: { source: EInboxIssueSource.FORMS },
    });
    mockActivities.set("act-email", {
      id: "act-email",
      verb: "created",
      source_data: { source: EInboxIssueSource.EMAIL },
    });
    mockActivities.set("act-in-app", {
      id: "act-in-app",
      verb: "created",
      source_data: { source: EInboxIssueSource.IN_APP },
    });
    mockActivities.set("act-github", {
      id: "act-github",
      verb: "created",
      source_data: { source: "GitHub" as EInboxIssueSource },
    });
    mockActivities.set("act-deleted", {
      id: "act-deleted",
      verb: "deleted",
    });

    await setLanguage("en");
    render(
      <TranslationProvider>
        <div data-testid="act-forms">
          <IssueDefaultActivity activityId="act-forms" ends={undefined} />
        </div>
        <div data-testid="act-email">
          <IssueDefaultActivity activityId="act-email" ends={undefined} />
        </div>
        <div data-testid="act-in-app">
          <IssueDefaultActivity activityId="act-in-app" ends={undefined} />
        </div>
        <div data-testid="act-github">
          <IssueDefaultActivity activityId="act-github" ends={undefined} />
        </div>
        <div data-testid="act-deleted">
          <IssueDefaultActivity activityId="act-deleted" ends={undefined} />
        </div>
      </TranslationProvider>
    );

    expect(screen.getByTestId("act-forms").textContent).toBe("created the work item via Forms.");
    expect(screen.getByTestId("act-email").textContent).toBe("created the work item via Email.");
    expect(screen.getByTestId("act-in-app").textContent).toBe("created the work item.");
    expect(screen.getByTestId("act-github").textContent).toBe("created the work item via GitHub.");
    expect(screen.getByTestId("act-deleted").textContent).toBe("deleted a work item.");

    await act(async () => {
      await setLanguage("zh-CN");
    });

    expect(screen.getByTestId("act-forms").textContent).toBe("通过 表单 创建了此工作项。");
    expect(screen.getByTestId("act-email").textContent).toBe("通过 电子邮件 创建了此工作项。");
    expect(screen.getByTestId("act-in-app").textContent).toBe("创建了此工作项。");
    expect(screen.getByTestId("act-github").textContent).toBe("通过 GitHub 创建了此工作项。");
    expect(screen.getByTestId("act-deleted").textContent).toBe("删除了一个工作项。");

    await act(async () => {
      await setLanguage("en");
    });

    expect(screen.getByTestId("act-forms").textContent).toBe("created the work item via Forms.");
    expect(screen.getByTestId("act-email").textContent).toBe("created the work item via Email.");
    expect(screen.getByTestId("act-github").textContent).toBe("created the work item via GitHub.");
  });
});
