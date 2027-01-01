/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// ui
import { Button } from "@makeplane/propel/components/button";
import { useTranslation } from "@plane/i18n";

const handleRetry = () => {
  window.location.reload();
};

function ErrorPage() {
  const { t } = useTranslation();

  return (
    <div className="grid h-screen place-items-center bg-surface-1 p-4">
      <div className="space-y-8 text-center">
        <div className="space-y-2">
          <h3 className="text-h6-semibold">{t("space.error_page.title")}</h3>
          <p className="mx-auto text-body-xs-regular text-secondary md:w-1/2">{t("space.error_page.description")}</p>
        </div>
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="primary"
            size="md"
            stretch="auto"
            label={t("space.error_page.refresh")}
            onClick={handleRetry}
          />
          {/* <Button variant="secondary" size="lg" onClick={() => {}}>
            Sign out
          </Button> */}
        </div>
      </div>
    </div>
  );
}

export default ErrorPage;
