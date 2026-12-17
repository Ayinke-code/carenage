import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    globalSetup: "./tests/global-setup.ts",
    setupFiles: "./tests/setup.ts",
    // Les fichiers partagent la même base : on les exécute l'un après l'autre
    fileParallelism: false,
  },
});
