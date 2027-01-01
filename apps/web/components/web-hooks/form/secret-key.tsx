/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useState } from "react";
import { observer } from "mobx-react";
import { useParams } from "next/navigation";
// icons
import { CopyOutline, HideOutline, RefreshOutline, ShowOutline } from "@makeplane/propel/icons";
import { useTranslation } from "@plane/i18n";
import { Button } from "@makeplane/propel/components/button";
import { Icon } from "@makeplane/propel/components/icon";
import { setToast } from "@plane/blocks/toast";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { Input, InputGroup } from "@makeplane/propel/components/input";
import type { IWebhook } from "@plane/types";
// ui
import { csvDownload, copyTextToClipboard } from "@plane/utils";
// hooks
import { useWebhook } from "@/hooks/store/use-webhook";
import { useWorkspace } from "@/hooks/store/use-workspace";
// types
import { usePlatformOS } from "@/hooks/use-platform-os";
// utils
import { getCurrentHookAsCSV } from "../utils";
// hooks

type Props = {
  data: Partial<IWebhook>;
};

export const WebhookSecretKey = observer(function WebhookSecretKey(props: Props) {
  const { data } = props;
  // states
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [shouldShowKey, setShouldShowKey] = useState(false);
  // router
  const { workspaceSlug, webhookId } = useParams();
  // store hooks
  const { currentWorkspace } = useWorkspace();
  const { currentWebhook, regenerateSecretKey, webhookSecretKey } = useWebhook();
  const { isMobile } = usePlatformOS();
  const { t } = useTranslation();
  const handleCopySecretKey = () => {
    if (!webhookSecretKey) return;

    copyTextToClipboard(webhookSecretKey)
      .then(() =>
        setToast({
          type: "success",
          title: t("success"),
          message: t("ui_copy.webhook_secret_key.copied_message"),
        })
      )
      .catch(() =>
        setToast({
          type: "error",
          title: t("toast.error"),
          message: t("ui_copy.webhook_secret_key.copy_failed_message"),
        })
      );
  };

  const handleRegenerateSecretKey = () => {
    if (!workspaceSlug || !data.id) return;

    setIsRegenerating(true);

    regenerateSecretKey(workspaceSlug.toString(), data.id)
      .then(() => {
        setToast({
          type: "success",
          title: t("success"),
          message: t("management.webhooks.secret_key.regenerated"),
        });

        if (currentWebhook && webhookSecretKey) {
          const csvData = getCurrentHookAsCSV(currentWorkspace, currentWebhook, webhookSecretKey);
          csvDownload(csvData, `webhook-secret-key-${Date.now()}`);
        }
      })
      .catch(() =>
        setToast({
          type: "error",
          title: t("error"),
          message: t("management.webhooks.secret_key.regenerate_error"),
        })
      )
      .finally(() => setIsRegenerating(false));
  };

  const toggleShowKey = () => setShouldShowKey((prevState) => !prevState);

  const SECRET_KEY_OPTIONS = [
    {
      label: shouldShowKey ? t("ui_copy.webhook_secret_key.hide_action") : t("ui_copy.webhook_secret_key.view_action"),
      Icon: shouldShowKey ? HideOutline : ShowOutline,
      onClick: toggleShowKey,
      key: "eye",
    },
    {
      label: t("ui_copy.webhook_secret_key.copy_action"),
      Icon: CopyOutline,
      onClick: handleCopySecretKey,
      key: "copy",
    },
  ];

  return (
    <>
      {(data || webhookSecretKey) && (
        <div className="space-y-2">
          {webhookId && <div className="text-body-sm-medium">{t("ui_copy.webhook_secret_key.label")}</div>}
          <div className="text-caption-sm-regular text-placeholder">
            {t("ui_copy.webhook_secret_key.signing_description")}
          </div>
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="min-w-0 flex-1 md:max-w-lg">
              <InputGroup size="md">
                <Input
                  size="md"
                  readOnly
                  type={shouldShowKey ? "text" : "password"}
                  value={webhookSecretKey ?? ""}
                  // without a key in hand (an existing webhook) only the mask is shown
                  placeholder={webhookSecretKey ? undefined : "•".repeat(30)}
                  aria-label={t("ui_copy.webhook_secret_key.label")}
                />
                {webhookSecretKey &&
                  SECRET_KEY_OPTIONS.map((option) => (
                    <IconButton
                      key={option.key}
                      type="button"
                      variant="ghost"
                      size="xs"
                      aria-label={option.label}
                      aria-pressed={option.key === "eye" ? shouldShowKey : undefined}
                      showTooltip={!isMobile}
                      onClick={option.onClick}
                      icon={<Icon icon={option.Icon} />}
                    />
                  ))}
              </InputGroup>
            </div>
            {data && (
              <div>
                <Button
                  variant="secondary"
                  size="md"
                  stretch="auto"
                  label={
                    isRegenerating
                      ? t("ui_copy.webhook_secret_key.regenerating_action")
                      : t("ui_copy.webhook_secret_key.regenerate_action")
                  }
                  onClick={handleRegenerateSecretKey}
                  loading={isRegenerating}
                  icon={<Icon icon={RefreshOutline} />}
                  iconPosition="start"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
});
