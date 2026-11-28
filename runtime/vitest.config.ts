import { defineConfig } from "vitest/config";

export const config = defineConfig({
  test: { include: ["test/**/*.test.ts"], testTimeout: 20000 },
});
export default config;
