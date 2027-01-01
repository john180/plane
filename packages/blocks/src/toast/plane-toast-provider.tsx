/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { Toast } from "@base-ui/react/toast";
import { Icon as PropelIcon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { ToastList, ToastViewport } from "@makeplane/propel/components/toast";
import { CloseOutline } from "@makeplane/propel/icons";
import type { ReactNode } from "react";
import { useTranslation } from "@plane/i18n";
import { toastManager } from "./toast-manager";

export type PlaneToastProviderProps = {
  children?: ReactNode;
};

/**
 * Mounts the toast viewport once, near the app root, and binds it to the shared {@link toastManager}
 * so the imperative `setToast` / `setPromiseToast` helpers reach it from anywhere. Composes Base UI's
 * toast primitives with Propel's styled `ToastViewport` and `ToastList` so both the region viewport
 * `aria-label` and each toast's close button `aria-label` update reactively with the active locale.
 */
export function PlaneToastProvider({ children }: PlaneToastProviderProps) {
  // plane hooks
  const { t } = useTranslation();

  return (
    <Toast.Provider toastManager={toastManager}>
      {children}
      <Toast.Portal>
        <Toast.Viewport aria-label={t("ui_a11y.toast.notifications")} render={<ToastViewport />}>
          <ToastList
            close={
              <IconButton variant="ghost" size="xs" aria-label={t("close")} icon={<PropelIcon icon={CloseOutline} />} />
            }
          />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}
PlaneToastProvider.displayName = "blocks.PlaneToastProvider";
