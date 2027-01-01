/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect, useId, useRef } from "react";
import { useTranslation } from "@plane/i18n";
import { registerAdminDocumentTitle, unregisterAdminDocumentTitle } from "@/helpers/app-metadata.helper";

export function useDocumentTitle(title: string, description?: string) {
  const { t } = useTranslation();
  const entryId = useId();
  const latestTranslateRef = useRef(t);

  useEffect(() => {
    latestTranslateRef.current = t;
    if (typeof document !== "undefined") {
      registerAdminDocumentTitle(entryId, title, document, t, description);
    }
  }, [entryId, title, description, t]);

  useEffect(
    () => () => {
      if (typeof document !== "undefined") {
        unregisterAdminDocumentTitle(entryId, document, latestTranslateRef.current);
      }
    },
    [entryId]
  );
}
