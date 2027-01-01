/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { Avatar } from "@makeplane/propel/components/avatar";
import { Badge } from "@makeplane/propel/components/badge";
import { AnchorButton } from "@makeplane/propel/components/anchor-button";
import { Icon } from "@makeplane/propel/components/icon";
import { DownloadOutline } from "@makeplane/propel/icons";
import { useTranslation } from "@plane/i18n";
import type { IExportData } from "@plane/types";
import { getDate, getFileURL, renderFormattedDate } from "@plane/utils";

type RowData = IExportData;
const checkExpiry = (inputDateString: string) => {
  const currentDate = new Date();
  const expiryDate = getDate(inputDateString);
  if (!expiryDate) return false;
  expiryDate.setDate(expiryDate.getDate() + 7);
  return expiryDate > currentDate;
};

const EXPORT_STATUS_KEY_MAP: Record<string, string> = {
  completed: "management.exporter.status.completed",
  processing: "management.exporter.status.processing",
  failed: "management.exporter.status.failed",
  expired: "management.exporter.status.expired",
  queued: "management.exporter.status.queued",
};

export const useExportColumns = () => {
  const { t } = useTranslation();

  const columns = [
    {
      key: "Exported By",
      content: t("management.exporter.columns.exported_by"),
      tdRender: (rowData: RowData) => {
        const { avatar_url, display_name, email } = rowData.initiated_by_detail;
        return (
          <div className="flex items-center gap-x-2">
            <Avatar
              size="2xs"
              src={avatar_url && avatar_url.trim() !== "" ? getFileURL(avatar_url) : undefined}
              alt={display_name || email}
              fallback={<span className="capitalize">{(email ?? display_name ?? "?")[0]}</span>}
            />
            <div>{display_name}</div>
          </div>
        );
      },
    },
    {
      key: "Exported On",
      content: t("management.exporter.columns.exported_on"),
      tdRender: (rowData: RowData) => <span>{renderFormattedDate(rowData.created_at)}</span>,
    },

    {
      key: "Exported projects",
      content: t("management.exporter.columns.exported_projects"),
      tdRender: (rowData: RowData) => (
        <div className="text-body-xs-regular">
          {t("management.exporter.projects_count", { count: rowData.project.length })}
        </div>
      ),
    },
    {
      key: "Format",
      content: t("management.exporter.columns.format"),
      tdRender: (rowData: RowData) => (
        <span className="text-body-xs-regular">
          {rowData.provider === "csv"
            ? "CSV"
            : rowData.provider === "xlsx"
              ? t("management.exporter.formats.excel")
              : rowData.provider === "json"
                ? "JSON"
                : ""}
        </span>
      ),
    },
    {
      key: "Status",
      content: t("management.exporter.columns.status"),
      tdRender: (rowData: RowData) => {
        const statusKey = EXPORT_STATUS_KEY_MAP[rowData.status];
        const statusLabel = statusKey ? t(statusKey) : rowData.status;
        return (
          <Badge
            size="sm"
            variant={
              rowData.status === "completed"
                ? "success"
                : rowData.status === "processing"
                  ? "warning"
                  : rowData.status === "failed"
                    ? "danger"
                    : rowData.status === "expired"
                      ? "orange"
                      : "neutral"
            }
            render={<span className="capitalize" />}
            label={statusLabel}
          />
        );
      },
    },
    {
      key: "Download",
      content: t("management.exporter.columns.download"),
      tdRender: (rowData: RowData) =>
        checkExpiry(rowData.created_at) ? (
          <>
            {rowData.status == "completed" ? (
              <div className="flex flex-col">
                <AnchorButton
                  variant="primary"
                  size="md"
                  target="_blank"
                  href={rowData?.url}
                  rel="noopener noreferrer"
                  icon={<Icon icon={DownloadOutline} />}
                  label={t("management.exporter.actions.download")}
                />
              </div>
            ) : (
              "-"
            )}
          </>
        ) : (
          <div className="text-caption-sm-regular text-danger-primary">{t("management.exporter.status.expired")}</div>
        ),
    },
  ];
  return columns;
};
