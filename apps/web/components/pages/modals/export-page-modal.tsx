/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useState } from "react";
import type { PageProps } from "@react-pdf/renderer";
import { pdf } from "@react-pdf/renderer";
import { Controller, useForm } from "react-hook-form";
import { useParams } from "react-router";
// plane editor
import type { EditorRefApi } from "@plane/editor";
import { useTranslation } from "@plane/i18n";
// plane ui
import { Button } from "@makeplane/propel/components/button";
import {
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogHeading,
  DialogMain,
  DialogTitle,
} from "@makeplane/propel/components/dialog";
import { Select, SelectDropdownPlacementContext } from "@plane/blocks/select";
import { setToast } from "@plane/blocks/toast";
// components
import { PDFDocument } from "@/components/editor/pdf";
// hooks
import { useParseEditorContent } from "@/hooks/use-parse-editor-content";

type Props = {
  editorRef: EditorRefApi | null;
  isOpen: boolean;
  onClose: () => void;
  pageTitle: string;
};

type TExportFormats = "pdf" | "markdown";
type TPageFormats = Exclude<PageProps["size"], undefined>;
type TContentVariety = "everything" | "no-assets";

type TFormValues = {
  export_format: TExportFormats;
  page_format: TPageFormats;
  content_variety: TContentVariety;
};

const EXPORT_FORMATS: TExportOption<TExportFormats>[] = [
  {
    key: "pdf",
    i18nLabel: "web_shell.pages.export.pdf",
  },
  {
    key: "markdown",
    i18nLabel: "web_shell.pages.export.markdown",
  },
];

const PAGE_FORMATS: TExportOption<TPageFormats>[] = [
  {
    key: "A4",
    label: "A4",
  },
  {
    key: "A3",
    label: "A3",
  },
  {
    key: "A2",
    label: "A2",
  },
  {
    key: "LETTER",
    i18nLabel: "web_shell.pages.export.page_formats.letter",
  },
  {
    key: "LEGAL",
    i18nLabel: "web_shell.pages.export.page_formats.legal",
  },
  {
    key: "TABLOID",
    i18nLabel: "web_shell.pages.export.page_formats.tabloid",
  },
];

const CONTENT_VARIETY: TExportOption<TContentVariety>[] = [
  {
    key: "everything",
    i18nLabel: "web_shell.pages.export.content.everything",
  },
  {
    key: "no-assets",
    i18nLabel: "web_shell.pages.export.content.no_images",
  },
];

// The dropdowns open flush with the control's right edge, as `placement="bottom-end"` did.
const DROPDOWN_PLACEMENT = { side: "bottom", align: "end" } as const;

const defaultValues: TFormValues = {
  export_format: "pdf",
  page_format: "A4",
  content_variety: "everything",
};

const initiateDownload = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
};

export function ExportPageModal(props: Props) {
  const { editorRef, isOpen, onClose, pageTitle } = props;
  const { t } = useTranslation();
  // states
  const [isExporting, setIsExporting] = useState(false);
  // params
  const { workspaceSlug, projectId } = useParams();
  // form info
  const { control, reset, watch } = useForm<TFormValues>({
    defaultValues,
  });
  // parse editor content
  const { replaceCustomComponentsFromHTMLContent, replaceCustomComponentsFromMarkdownContent } = useParseEditorContent({
    projectId,
    workspaceSlug: workspaceSlug ?? "",
  });
  // derived values
  const selectedExportFormat = watch("export_format");
  const selectedPageFormat = watch("page_format");
  const selectedContentVariety = watch("content_variety");
  const isPDFSelected = selectedExportFormat === "pdf";
  const fileName = pageTitle
    ?.toLowerCase()
    ?.replace(/[^a-z0-9-_]/g, "-")
    .replace(/-+/g, "-");
  // handle modal close
  const handleClose = () => {
    onClose();
    setTimeout(() => {
      reset();
    }, 300);
  };

  // handle export as a PDF
  const handleExportAsPDF = async () => {
    try {
      const pageContent = `<h1 class="page-title">${pageTitle}</h1>${editorRef?.getDocument().html ?? "<p></p>"}`;
      const parsedPageContent = await replaceCustomComponentsFromHTMLContent({
        htmlContent: pageContent,
        noAssets: selectedContentVariety === "no-assets",
      });

      const blob = await pdf(<PDFDocument content={parsedPageContent} pageFormat={selectedPageFormat} />).toBlob();
      initiateDownload(blob, `${fileName}-${selectedPageFormat.toString().toLowerCase()}.pdf`);
    } catch (error) {
      throw new Error(`Error in exporting as a PDF: ${error}`, { cause: error });
    }
  };
  // handle export as markdown
  const handleExportAsMarkdown = async () => {
    try {
      const markdownContent = editorRef?.getMarkDown() ?? "";
      const parsedMarkdownContent = replaceCustomComponentsFromMarkdownContent({
        markdownContent,
        noAssets: selectedContentVariety === "no-assets",
      });

      const blob = new Blob([parsedMarkdownContent], { type: "text/markdown" });
      initiateDownload(blob, `${fileName}.md`);
    } catch (error) {
      throw new Error(`Error in exporting as markdown: ${error}`, { cause: error });
    }
  };
  // handle export
  const handleExport = async () => {
    setIsExporting(true);
    try {
      if (selectedExportFormat === "pdf") {
        await handleExportAsPDF();
      }
      if (selectedExportFormat === "markdown") {
        await handleExportAsMarkdown();
      }
      setToast({
        type: "success",
        title: t("common.success"),
        message: t("page_export.toasts.success"),
      });
      handleClose();
    } catch (error) {
      console.error("Error in exporting page:", error);
      setToast({
        type: "error",
        title: t("common.error.label"),
        message: t("page_export.toasts.error"),
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <DialogContent size="xs">
        <DialogMain>
          <DialogHeader>
            <DialogHeading>
              <DialogTitle>{t("page_export.title")}</DialogTitle>
            </DialogHeading>
          </DialogHeader>
          <DialogBody>
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="shrink-0 text-body-sm-medium text-primary">
                  {t("page_export.fields.export_format")}
                </span>
                <Controller
                  control={control}
                  name="export_format"
                  render={({ field: { onChange, value } }) => (
                    <ExportOptionSelect
                      label={t("page_export.fields.export_format")}
                      options={EXPORT_FORMATS}
                      value={value}
                      onChange={(val) => onChange(val as TExportFormats)}
                    />
                  )}
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="shrink-0 text-body-sm-medium text-primary">
                  {t("page_export.fields.include_content")}
                </span>
                <Controller
                  control={control}
                  name="content_variety"
                  render={({ field: { onChange, value } }) => (
                    <ExportOptionSelect
                      label={t("page_export.fields.include_content")}
                      options={CONTENT_VARIETY}
                      value={value}
                      onChange={(val) => onChange(val as TContentVariety)}
                    />
                  )}
                />
              </div>
              {isPDFSelected && (
                <div className="flex items-center justify-between gap-2">
                  <span className="shrink-0 text-body-sm-medium text-primary">
                    {t("page_export.fields.page_format")}
                  </span>
                  <Controller
                    control={control}
                    name="page_format"
                    render={({ field: { onChange, value } }) => (
                      <ExportOptionSelect
                        label={t("page_export.fields.page_format")}
                        options={PAGE_FORMATS}
                        value={value}
                        onChange={(val) => onChange(val as TPageFormats)}
                      />
                    )}
                  />
                </div>
              )}
            </div>
          </DialogBody>
        </DialogMain>
        <DialogActions>
          <Button variant="secondary" size="md" stretch="auto" label={t("common.cancel")} onClick={handleClose} />
          <Button
            variant="primary"
            size="md"
            stretch="auto"
            label={isExporting ? t("page_export.exporting") : t("export")}
            loading={isExporting}
            onClick={handleExport}
          />
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

type TExportOption<T> = { key: T; label?: string; i18nLabel?: string };

/** Borderless single-select for one export setting (legacy `CustomSelect` with `buttonClassName="border-none"`). */
function ExportOptionSelect<T>(props: {
  label: string;
  options: TExportOption<T>[];
  value: T;
  onChange: (value: string) => void;
}) {
  const { label, options, value, onChange } = props;
  const { t } = useTranslation();
  const getOptionText = (option: TExportOption<T>) =>
    option.i18nLabel ? t(option.i18nLabel) : (option.label ?? String(option.key));
  // derive the selection from the stored key, so an unknown key still renders instead of blanking
  const selected = options.find((option) => option.key === value) ?? { key: value, label: String(value) };

  return (
    <div className="flex-shrink-0">
      <SelectDropdownPlacementContext.Provider value={DROPDOWN_PLACEMENT}>
        <Select<TExportOption<T>>
          getValues={() => options}
          value={selected}
          onChange={onChange}
          getOptionValue={(option) => String(option.key)}
          getOptionLabel={getOptionText}
          showSearch={false}
          pinSelected={false}
          // never shown (a value is always selected); it names the trigger, e.g. "Export format, PDF"
          placeholder={label}
        >
          {/* Ghost triggers hide their chevron until hover; this row keeps it visible. */}
          <Select.Trigger variant="select-ghost-md" className="w-auto text-secondary [&_svg]:visible">
            <span className="truncate">{getOptionText(selected)}</span>
          </Select.Trigger>
        </Select>
      </SelectDropdownPlacementContext.Provider>
    </div>
  );
}
