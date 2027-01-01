import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@plane/constants": path.resolve(import.meta.dirname, "../constants/src/index.ts"),
      "@plane/types": path.resolve(import.meta.dirname, "../types/src/index.ts"),
    },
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
