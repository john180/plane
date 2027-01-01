import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: [{ find: /^@plane\/i18n$/, replacement: path.resolve(import.meta.dirname, "./src/index.ts") }],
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
