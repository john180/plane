/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^@plane\/blocks\/(?!package\.json$)(.+)$/,
        replacement: path.resolve(import.meta.dirname, "src/$1"),
      },
      {
        find: "next/link",
        replacement: path.resolve(import.meta.dirname, "../../apps/web/app/compat/next/link.tsx"),
      },
      {
        find: "next/navigation",
        replacement: path.resolve(import.meta.dirname, "../../apps/web/app/compat/next/navigation.ts"),
      },
      {
        find: "@",
        replacement: path.resolve(import.meta.dirname, "../../apps/web"),
      },
    ],
  },
  test: {
    server: {
      deps: {
        inline: ["i18next-icu"],
      },
    },
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.stories.{ts,tsx}", "src/**/index.ts", "src/**/*types*.{ts,tsx}"],
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["src/**/*.test.ts"],
          environment: "node",
        },
      },
      {
        // Component tests that need a DOM but not a real browser, so `pnpm test` stays runnable
        // without browsers.
        extends: true,
        test: {
          name: "dom",
          include: ["src/**/*.test.tsx", "tests/**/*.test.tsx"],
          environment: "jsdom",
          setupFiles: ["./vitest.setup.dom.ts"],
        },
      },
    ],
  },
});
