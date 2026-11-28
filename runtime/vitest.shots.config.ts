import { defineConfig } from "vitest/config";

// Screenshots are platform-specific, so they are not part of "npm test" (and so not part of CI). Run: npm run test:shots
export default defineConfig({
  test: { include: ["test/**/*.shots.ts"], testTimeout: 60000 },
});
