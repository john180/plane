import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^@plane\/i18n$/,
        replacement: fileURLToPath(new URL("./src/index.ts", import.meta.url)),
      },
    ],
  },
  test: {
    environment: "node",
    exclude: ["**/node_modules/**", "scripts/lib/hardcoded.test.ts", "src/core/tour.test.ts"],
    server: {
      deps: {
        inline: ["i18next-icu"],
      },
    },
  },
});
