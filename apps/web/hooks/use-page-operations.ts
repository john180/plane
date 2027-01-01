/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useTranslation } from "@plane/i18n";
import { useMemo } from "react";
// plane imports
import { IS_FAVORITE_MENU_OPEN } from "@plane/constants";
import { setToast } from "@plane/blocks/toast";
import { EPageAccess } from "@plane/types";
import { copyUrlToClipboard } from "@plane/utils";
// hooks
import { useCollaborativePageActions } from "@/hooks/use-collaborative-page-actions";
// store types
import type { TPageInstance } from "@/store/pages/base-page";
// local storage
import useLocalStorage from "./use-local-storage";

export type TPageOperations = {
  toggleLock: () => void;
  toggleAccess: () => void;
  toggleFavorite: () => void;
  openInNewTab: () => void;
  copyLink: () => void;
  duplicate: () => void;
  toggleArchive: () => void;
};

type Props = {
  page: TPageInstance;
};

export const usePageOperations = (
  props: Props
): {
  pageOperations: TPageOperations;
} => {
  const { t } = useTranslation();
  const { page } = props;
  // derived values
  const {
    access,
    addToFavorites,
    archived_at,
    duplicate,
    is_favorite,
    is_locked,
    getRedirectionLink,
    removePageFromFavorites,
  } = page;
  // collaborative actions
  const { executeCollaborativeAction } = useCollaborativePageActions(props);
  // local storage
  const { setValue: toggleFavoriteMenu, storedValue: isFavoriteMenuOpen } = useLocalStorage<boolean>(
    IS_FAVORITE_MENU_OPEN,
    false
  );
  // page operations
  const pageOperations: TPageOperations = useMemo(() => {
    const pageLink = getRedirectionLink();

    return {
      copyLink: async () => {
        await copyUrlToClipboard(pageLink);
        setToast({
          type: "success",
          title: t("web_shell.pages.operations.link_copied_title"),
          message: t("web_shell.pages.operations.link_copied_message"),
        });
      },
      duplicate: async () => {
        try {
          await duplicate();
          setToast({
            type: "success",
            title: t("common.success"),
            message: t("web_shell.pages.operations.duplicated_success"),
          });
        } catch (_error) {
          setToast({
            type: "error",
            title: t("common.error.label"),
            message: t("web_shell.pages.operations.duplicated_error"),
          });
        }
      },
      move: async () => {},
      openInNewTab: () => window.open(pageLink, "_blank"),
      toggleAccess: async () => {
        const isCurrentlyPublic = access === EPageAccess.PUBLIC;
        try {
          if (isCurrentlyPublic)
            await executeCollaborativeAction({ type: "sendMessageToServer", message: "make-private" });
          else await executeCollaborativeAction({ type: "sendMessageToServer", message: "make-public" });
          setToast({
            type: "success",
            title: t("common.success"),
            message: t(
              isCurrentlyPublic
                ? "web_shell.pages.operations.marked_private_success"
                : "web_shell.pages.operations.marked_public_success"
            ),
          });
        } catch (_error) {
          setToast({
            type: "error",
            title: t("common.error.label"),
            message: t(
              isCurrentlyPublic
                ? "web_shell.pages.operations.marked_private_error"
                : "web_shell.pages.operations.marked_public_error"
            ),
          });
        }
      },
      toggleArchive: async () => {
        if (archived_at) {
          try {
            await executeCollaborativeAction({ type: "sendMessageToServer", message: "unarchive" });
            setToast({
              type: "success",
              title: t("common.success"),
              message: t("web_shell.pages.operations.restored_success"),
            });
          } catch (_error) {
            setToast({
              type: "error",
              title: t("common.error.label"),
              message: t("web_shell.pages.operations.restored_error"),
            });
          }
        } else {
          try {
            await executeCollaborativeAction({ type: "sendMessageToServer", message: "archive" });
            setToast({
              type: "success",
              title: t("common.success"),
              message: t("web_shell.pages.operations.archived_success"),
            });
          } catch (_error) {
            setToast({
              type: "error",
              title: t("common.error.label"),
              message: t("web_shell.pages.operations.archived_error"),
            });
          }
        }
      },
      toggleFavorite: async () => {
        if (is_favorite) {
          try {
            await removePageFromFavorites();
            setToast({
              type: "success",
              title: t("common.success"),
              message: t("web_shell.pages.operations.favorite_removed_success"),
            });
          } catch (_error) {
            setToast({
              type: "error",
              title: t("common.error.label"),
              message: t("web_shell.pages.operations.favorite_removed_error"),
            });
          }
        } else {
          try {
            await addToFavorites();
            if (!isFavoriteMenuOpen) toggleFavoriteMenu(true);
            setToast({
              type: "success",
              title: t("common.success"),
              message: t("web_shell.pages.operations.favorite_added_success"),
            });
          } catch (_error) {
            setToast({
              type: "error",
              title: t("common.error.label"),
              message: t("web_shell.pages.operations.favorite_added_error"),
            });
          }
        }
      },
      toggleLock: async () => {
        if (is_locked) {
          try {
            await executeCollaborativeAction({ type: "sendMessageToServer", message: "unlock" });
            setToast({
              type: "success",
              title: t("common.success"),
              message: t("web_shell.pages.operations.unlocked_success"),
            });
          } catch (_error) {
            setToast({
              type: "error",
              title: t("common.error.label"),
              message: t("web_shell.pages.operations.unlocked_error"),
            });
          }
        } else {
          try {
            await executeCollaborativeAction({ type: "sendMessageToServer", message: "lock" });
            setToast({
              type: "success",
              title: t("common.success"),
              message: t("web_shell.pages.operations.locked_success"),
            });
          } catch (_error) {
            setToast({
              type: "error",
              title: t("common.error.label"),
              message: t("web_shell.pages.operations.locked_error"),
            });
          }
        }
      },
    };
  }, [
    access,
    addToFavorites,
    archived_at,
    duplicate,
    executeCollaborativeAction,
    getRedirectionLink,
    is_favorite,
    is_locked,
    isFavoriteMenuOpen,
    removePageFromFavorites,
    t,
    toggleFavoriteMenu,
  ]);
  return {
    pageOperations,
  };
};
