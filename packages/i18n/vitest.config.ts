import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^@plane\/i18n$/,
        replacement: fileURLToPath(new URL("./src/index.ts", import.meta.url)),
      },
      {
        find: /^@plane\/constants$/,
        replacement: fileURLToPath(new URL("../constants/src/index.ts", import.meta.url)),
      },
      {
        find: /^@plane\/types$/,
        replacement: fileURLToPath(new URL("../types/src/index.ts", import.meta.url)),
      },
      {
        find: /^@plane\/utils$/,
        replacement: fileURLToPath(new URL("../utils/src/index.ts", import.meta.url)),
      },
    ],
  },
  test: {
    environment: "node",
    exclude: [
      "**/node_modules/**",
      "scripts/lib/hardcoded.test.ts",
      "scripts/bundle.test.ts",
      "src/core/icu-node-esm.test.ts",
    ],
    server: {
      deps: {
        inline: ["i18next-icu"],
      },
    },
  },
});
