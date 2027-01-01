/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useRef } from "react";
import { observer } from "mobx-react";
import type { UseFormSetValue } from "react-hook-form";
// plane imports
import { useTranslation } from "@plane/i18n";
import { Button } from "@makeplane/propel/components/button";
import { setToast } from "@plane/blocks/toast";
import type { IUserTheme } from "@plane/types";

type Props = {
  handleUpdateTheme: (formData: IUserTheme) => Promise<void>;
  setValue: UseFormSetValue<IUserTheme>;
};

class ThemeImportValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ThemeImportValidationError";
  }
}

export const CustomThemeImportConfigButton = observer(function CustomThemeImportConfigButton(props: Props) {
  const { handleUpdateTheme, setValue } = props;
  // refs
  const fileInputRef = useRef<HTMLInputElement>(null);
  // translation
  const { t } = useTranslation();

  const handleUploadConfig = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      let config: IUserTheme;
      try {
        config = JSON.parse(text) as IUserTheme;
      } catch {
        throw new ThemeImportValidationError(t("management.theme.validation.invalid_json"));
      }

      // Validate required fields
      if (!config.primary || !config.background) {
        throw new ThemeImportValidationError(t("management.theme.validation.missing_required_fields"));
      }

      // Validate hex color format
      const hexPattern = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
      if (!hexPattern.test(config.primary)) {
        throw new ThemeImportValidationError(t("management.theme.validation.invalid_brand_hex"));
      }
      if (!hexPattern.test(config.background)) {
        throw new ThemeImportValidationError(t("management.theme.validation.invalid_neutral_hex"));
      }

      // Validate theme mode
      const themeMode = config.darkPalette ?? false;
      if (typeof themeMode !== "boolean") {
        throw new ThemeImportValidationError(t("management.theme.validation.invalid_theme_mode"));
      }

      // Apply the configuration to form
      const formData: IUserTheme = {
        theme: "custom",
        primary: config.primary,
        background: config.background,
        darkPalette: themeMode,
      };

      // Update form values
      setValue("primary", formData.primary);
      setValue("background", formData.background);
      setValue("darkPalette", formData.darkPalette);
      setValue("theme", "custom");

      // Apply the theme
      await handleUpdateTheme(formData);

      setToast({
        type: "success",
        title: t("success"),
        message: t("management.theme.toasts.import_success"),
      });
    } catch (error) {
      console.error("Failed to upload config:", error);
      setToast({
        type: "error",
        title: t("error"),
        message:
          error instanceof ThemeImportValidationError ? error.message : t("management.theme.toasts.import_error"),
      });
    } finally {
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  return (
    <>
      <input ref={fileInputRef} type="file" accept=".json" onChange={handleUploadConfig} className="hidden" />
      <Button
        variant="secondary"
        size="md"
        stretch="auto"
        type="button"
        label={t("common.import_config")}
        onClick={() => fileInputRef.current?.click()}
      />
    </>
  );
});
