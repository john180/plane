/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { createFormError, initPromise, setLanguage, TranslationProvider, useTranslation } from "@plane/i18n";
import type { TIssue, TProject } from "@plane/types";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect, useRef } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ControllerInput } from "../../../apps/admin/components/common/controller-input";
import { IssueTitleInput } from "../../../apps/web/components/issues/issue-modal/components/title-input";
import ProjectCommonAttributes from "../../../apps/web/components/project/create/common-attributes";

function IssueTitleFormHarness({
  onSubmit,
  onMount,
  onUnmount,
}: {
  onSubmit: (data: Partial<TIssue>) => void;
  onMount?: () => void;
  onUnmount?: () => void;
}) {
  const issueTitleRef = useRef<HTMLInputElement | null>(null);
  const { control, formState, handleSubmit } = useForm<TIssue>({
    defaultValues: { name: "" } as TIssue,
  });

  useEffect(() => {
    onMount?.();
    return () => {
      onUnmount?.();
    };
  }, [onMount, onUnmount]);

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <IssueTitleInput
        control={control}
        issueTitleRef={issueTitleRef}
        formState={formState}
        handleFormChange={() => {}}
      />
      <button type="submit">submit-issue</button>
    </form>
  );
}

function ProjectAttributesFormHarness({
  onSubmit,
  onSetDuplicateIdentifier,
  onSetServerDescriptionError,
}: {
  onSubmit: (data: Partial<TProject>) => void;
  onSetDuplicateIdentifier?: (trigger: () => void) => void;
  onSetServerDescriptionError?: (trigger: () => void) => void;
}) {
  const methods = useForm<TProject>({
    defaultValues: { name: "", identifier: "", description: "" } as TProject,
  });

  useEffect(() => {
    onSetDuplicateIdentifier?.(() => {
      methods.setError("identifier", {
        type: "manual",
        message: createFormError("common.identifier_already_exists"),
      });
    });
    onSetServerDescriptionError?.(() => {
      methods.setError("description", {
        type: "manual",
        message: "Server custom error: description rejected",
      });
    });
  }, [methods, onSetDuplicateIdentifier, onSetServerDescriptionError]);

  return (
    <FormProvider {...methods}>
      <form onSubmit={methods.handleSubmit(onSubmit)}>
        <ProjectCommonAttributes
          setValue={methods.setValue}
          isMobile={false}
          shouldAutoSyncIdentifier={false}
          setShouldAutoSyncIdentifier={() => {}}
        />
        <button type="submit">submit-project</button>
      </form>
    </FormProvider>
  );
}

function AdminControllerInputFormHarness({
  onSubmit,
  onMount,
  onUnmount,
}: {
  onSubmit: (data: { smtp_host: string }) => void;
  onMount?: () => void;
  onUnmount?: () => void;
}) {
  const { t } = useTranslation();
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<{ smtp_host: string }>({
    defaultValues: { smtp_host: "" },
  });

  useEffect(() => {
    onMount?.();
    return () => {
      onUnmount?.();
    };
  }, [onMount, onUnmount]);

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <ControllerInput
        control={control}
        type="text"
        name="smtp_host"
        label={t("admin.common.settings")}
        placeholder={t("admin.common.settings")}
        error={Boolean(errors.smtp_host)}
        required
      />
      <button type="submit">submit-admin</button>
    </form>
  );
}

describe("Form validation errors follow live locale switching (Batch F2)", () => {
  beforeAll(async () => {
    await initPromise;
  });

  beforeEach(async () => {
    window.localStorage.clear();
    await act(async () => {
      await setLanguage("en");
    });
  });

  afterEach(async () => {
    window.localStorage.clear();
    await act(async () => {
      await setLanguage("en");
    });
  });

  it("IssueTitleInput: updates empty, whitespace, and 256-char errors across en -> zh-CN -> en without remounting, submitting, or losing input/focus", async () => {
    const onSubmit = vi.fn();
    const onMount = vi.fn();
    const onUnmount = vi.fn();

    render(
      <TranslationProvider>
        <IssueTitleFormHarness onSubmit={onSubmit} onMount={onMount} onUnmount={onUnmount} />
      </TranslationProvider>
    );

    const input = screen.getByPlaceholderText("Title") as HTMLInputElement;
    // Initial error-free state
    expect(screen.queryByText("Title is required")).toBeNull();
    expect(screen.queryByText("标题为必填项")).toBeNull();

    // 1) Empty submit triggers required error in English
    fireEvent.click(screen.getByText("submit-issue"));
    expect(await screen.findByText("Title is required")).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();

    // Keep focus on input while switching en -> zh-CN -> en
    input.focus();
    expect(document.activeElement).toBe(input);

    await act(async () => {
      await setLanguage("zh-CN");
    });

    await waitFor(() => {
      expect(screen.getByText("标题为必填项")).toBeTruthy();
      expect(screen.getByPlaceholderText("标题")).toBe(input);
    });
    expect(screen.queryByText("Title is required")).toBeNull();
    expect(document.activeElement).toBe(input);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onMount).toHaveBeenCalledTimes(1);
    expect(onUnmount).not.toHaveBeenCalled();

    await act(async () => {
      await setLanguage("en");
    });

    await waitFor(() => {
      expect(screen.getByText("Title is required")).toBeTruthy();
      expect(screen.getByPlaceholderText("Title")).toBe(input);
    });
    expect(screen.queryByText("标题为必填项")).toBeNull();
    expect(document.activeElement).toBe(input);

    // 2) Whitespace-only value triggers validate error and preserves user input across locale switch
    fireEvent.change(input, { target: { value: "   " } });
    fireEvent.click(screen.getByText("submit-issue"));
    expect(await screen.findByText("Title is required")).toBeTruthy();

    await act(async () => {
      await setLanguage("zh-CN");
    });
    await waitFor(() => {
      expect(screen.getByText("标题为必填项")).toBeTruthy();
    });
    expect(input.value).toBe("   ");

    // 3) 256-character boundary triggers maxLength error and switches cleanly zh-CN -> en -> zh-CN
    const overLimitValue = "a".repeat(256);
    fireEvent.change(input, { target: { value: overLimitValue } });
    fireEvent.click(screen.getByText("submit-issue"));
    expect(await screen.findByText("标题应少于255个字符")).toBeTruthy();

    await act(async () => {
      await setLanguage("en");
    });
    await waitFor(() => {
      expect(screen.getByText("Title should be less than 255 characters")).toBeTruthy();
    });
    expect(input.value).toBe(overLimitValue);
    expect(onSubmit).not.toHaveBeenCalled();

    await act(async () => {
      await setLanguage("zh-CN");
    });
    await waitFor(() => {
      expect(screen.getByText("标题应少于255个字符")).toBeTruthy();
    });
    expect(input.value).toBe(overLimitValue);

    // 4) Correcting to 255 characters clears error and submits successfully
    const validBoundaryValue = "b".repeat(255);
    fireEvent.change(input, { target: { value: validBoundaryValue } });
    fireEvent.click(screen.getByText("submit-issue"));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByText("标题应少于255个字符")).toBeNull();
    expect(screen.queryByText("Title should be less than 255 characters")).toBeNull();
    expect(onMount).toHaveBeenCalledTimes(1);
    expect(onUnmount).not.toHaveBeenCalled();
  });

  it("IssueTitleInput: supports reverse direction starting in zh-CN -> en -> zh-CN", async () => {
    await act(async () => {
      await setLanguage("zh-CN");
    });

    const onSubmit = vi.fn();
    render(
      <TranslationProvider>
        <IssueTitleFormHarness onSubmit={onSubmit} />
      </TranslationProvider>
    );

    const input = screen.getByPlaceholderText("标题") as HTMLInputElement;
    fireEvent.click(screen.getByText("submit-issue"));
    expect(await screen.findByText("标题为必填项")).toBeTruthy();

    await act(async () => {
      await setLanguage("en");
    });
    await waitFor(() => {
      expect(screen.getByText("Title is required")).toBeTruthy();
      expect(screen.getByPlaceholderText("Title")).toBe(input);
    });

    await act(async () => {
      await setLanguage("zh-CN");
    });
    await waitFor(() => {
      expect(screen.getByText("标题为必填项")).toBeTruthy();
      expect(screen.getByPlaceholderText("标题")).toBe(input);
    });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("ProjectCommonAttributes: updates required, interpolated maxLength, and structured setError while keeping plain server errors verbatim", async () => {
    const onSubmit = vi.fn();
    let triggerDuplicateIdentifier: (() => void) | undefined;
    let triggerServerDescriptionError: (() => void) | undefined;

    render(
      <TranslationProvider>
        <ProjectAttributesFormHarness
          onSubmit={onSubmit}
          onSetDuplicateIdentifier={(fn) => {
            triggerDuplicateIdentifier = fn;
          }}
          onSetServerDescriptionError={(fn) => {
            triggerServerDescriptionError = fn;
          }}
        />
      </TranslationProvider>
    );

    // 1) Submit empty -> required errors appear in English
    fireEvent.click(screen.getByText("submit-project"));
    expect(await screen.findByText("Name is required")).toBeTruthy();
    expect(screen.getByText("Project ID is required")).toBeTruthy();

    await act(async () => {
      await setLanguage("zh-CN");
    });
    await waitFor(() => {
      expect(screen.getByText("名称为必填项")).toBeTruthy();
      expect(screen.getByText("项目ID为必填项")).toBeTruthy();
    });

    // 2) Enter > 10 chars identifier -> interpolated maxLength error switches zh-CN -> en -> zh-CN
    const identifierInput = document.getElementById("identifier") as HTMLInputElement;
    expect(identifierInput).toBeTruthy();
    fireEvent.change(identifierInput, { target: { value: "ABCDEFGHIJK" } });
    fireEvent.click(screen.getByText("submit-project"));

    const zhMaxErr = await screen.findByText(/10/);
    const zhMaxErrText = zhMaxErr.textContent;
    expect(zhMaxErrText).not.toContain("{max}");

    await act(async () => {
      await setLanguage("en");
    });
    await waitFor(() => {
      const enMaxErr = screen.getByText(/10/);
      expect(enMaxErr.textContent).not.toBe(zhMaxErrText);
      expect(enMaxErr.textContent).not.toContain("{max}");
    });
    expect(identifierInput.value).toBe("ABCDEFGHIJK");

    // 3) Structured setError switches locale, while plain server string stays verbatim
    act(() => {
      triggerDuplicateIdentifier?.();
      triggerServerDescriptionError?.();
    });

    expect(await screen.findByText("Identifier already exists")).toBeTruthy();
    expect(screen.getByText("Server custom error: description rejected")).toBeTruthy();

    await act(async () => {
      await setLanguage("zh-CN");
    });
    await waitFor(() => {
      expect(screen.getByText("标识符已存在")).toBeTruthy();
    });
    expect(screen.queryByText("Identifier already exists")).toBeNull();
    // Plain server error must remain untouched
    expect(screen.getByText("Server custom error: description rejected")).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("Admin ControllerInput: updates required error and interpolated field label across en -> zh-CN -> en without remounting", async () => {
    const onSubmit = vi.fn();
    const onMount = vi.fn();
    const onUnmount = vi.fn();

    render(
      <TranslationProvider>
        <AdminControllerInputFormHarness onSubmit={onSubmit} onMount={onMount} onUnmount={onUnmount} />
      </TranslationProvider>
    );

    fireEvent.click(screen.getByText("submit-admin"));
    expect(await screen.findByText("Settings is required.")).toBeTruthy();

    await act(async () => {
      await setLanguage("zh-CN");
    });
    await waitFor(() => {
      expect(screen.getByText("设置为必填项。")).toBeTruthy();
    });
    expect(screen.queryByText("Settings is required.")).toBeNull();

    await act(async () => {
      await setLanguage("en");
    });
    await waitFor(() => {
      expect(screen.getByText("Settings is required.")).toBeTruthy();
    });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onMount).toHaveBeenCalledTimes(1);
    expect(onUnmount).not.toHaveBeenCalled();
  });
});
