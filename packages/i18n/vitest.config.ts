import { defineConfig } from "vitest/config";

export default defineConfig({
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
