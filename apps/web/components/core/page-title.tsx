/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect, useRef } from "react";
import { useTranslation } from "@plane/i18n";
import { registerPageHeadTitle, syncDefaultAppMetadata, unregisterPageHeadTitle } from "@/helpers/app-metadata.helper";

type PageHeadTitleProps = {
  title?: string;
  description?: string;
};

export function DefaultAppMetadata() {
  const { t } = useTranslation();

  useEffect(() => {
    syncDefaultAppMetadata(document, t);
  }, [t]);

  return null;
}

export function PageHead(props: PageHeadTitleProps) {
  const { title } = props;
  const { t } = useTranslation();
  const entryIdRef = useRef<symbol | null>(null);
  const latestTranslateRef = useRef(t);
  latestTranslateRef.current = t;

  if (!entryIdRef.current) {
    entryIdRef.current = Symbol("PageHead");
  }

  useEffect(() => {
    const id = entryIdRef.current!;
    registerPageHeadTitle(id, title, document, t);
  }, [title, t]);

  useEffect(() => {
    const id = entryIdRef.current!;
    return () => {
      unregisterPageHeadTitle(id, document, latestTranslateRef.current);
    };
  }, []);

  return null;
}
