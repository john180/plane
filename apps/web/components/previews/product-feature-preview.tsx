/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TTranslationKeys } from "@plane/i18n";
import { useTranslation } from "@plane/i18n";
import {
  CyclesPreviewScene,
  IntakePreviewScene,
  ModulesPreviewScene,
  PagesPreviewScene,
  ViewsPreviewScene,
  WorkItemsPreviewScene,
} from "./feature-preview-scenes";
import { PreviewFrame } from "./preview-primitives";
import type { TPreviewVariant } from "./preview-primitives";

export type TProductPreviewFeature = "work-items" | "cycles" | "modules" | "views" | "pages" | "intake";

type TProductFeaturePreviewProps = {
  feature: TProductPreviewFeature;
  variant: TPreviewVariant;
  isDark?: boolean;
};

const FEATURE_META: Record<
  TProductPreviewFeature,
  {
    ariaKey: TTranslationKeys;
    darkBackdrop: boolean;
    Scene: React.FC<{ variant: TPreviewVariant; isDark: boolean }>;
  }
> = {
  "work-items": {
    ariaKey: "product_previews.aria.work_items",
    darkBackdrop: false,
    Scene: WorkItemsPreviewScene,
  },
  cycles: {
    ariaKey: "product_previews.aria.cycles",
    darkBackdrop: false,
    Scene: CyclesPreviewScene,
  },
  modules: {
    ariaKey: "product_previews.aria.modules",
    darkBackdrop: true,
    Scene: ModulesPreviewScene,
  },
  views: {
    ariaKey: "product_previews.aria.views",
    darkBackdrop: true,
    Scene: ViewsPreviewScene,
  },
  pages: {
    ariaKey: "product_previews.aria.pages",
    darkBackdrop: true,
    Scene: PagesPreviewScene,
  },
  intake: {
    ariaKey: "product_previews.aria.intake",
    darkBackdrop: true,
    Scene: IntakePreviewScene,
  },
};

export function ProductFeaturePreview({ feature, variant, isDark = false }: TProductFeaturePreviewProps) {
  const { t } = useTranslation();
  const { ariaKey, darkBackdrop, Scene } = FEATURE_META[feature];

  return (
    <PreviewFrame ariaLabel={t(ariaKey)} variant={variant} isDark={isDark} darkBackdrop={darkBackdrop}>
      <Scene variant={variant} isDark={isDark} />
    </PreviewFrame>
  );
}
