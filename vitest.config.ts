import path from "path";
import { defineConfig, defineProject } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  test: {
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
    },
    projects: [
      defineProject({
        resolve: {
          alias: {
            "@": path.resolve(__dirname, "src"),
          },
        },
        test: {
          name: "ui",
          include: ["tests/ui/**/*.test.ts", "tests/ui/**/*.test.tsx"],
          environment: "jsdom",
          setupFiles: ["tests/setup/ui.setup.ts"],
        },
      }),
      defineProject({
        resolve: {
          alias: {
            "@": path.resolve(__dirname, "src"),
          },
        },
        test: {
          name: "api",
          include: ["tests/api/**/*.test.ts", "tests/events/**/*.test.ts"],
          environment: "node",
          setupFiles: ["tests/setup/api.setup.ts"],
          // The analyticsLean* PGlite tests can exceed vitest's 5s default on a
          // loaded runner (full-suite CI). Tests with an explicit timeout keep it.
          testTimeout: 30_000,
          hookTimeout: 30_000,
        },
      }),
      defineProject({
        resolve: {
          alias: {
            "@": path.resolve(__dirname, "src"),
          },
        },
        test: {
          name: "lib",
          // Wire in tests/lib for the retry-wrapper unit tests. The
          // pre-existing tests/lib/golfStats.test.ts is excluded here — it
          // predates any project wiring (see PR #129 discussion) and has a
          // known WHS-cap assertion failure that is out of scope for this PR.
          include: [
            "tests/lib/loopAdminRetry.test.ts",
            "tests/lib/shopifyRetry.test.ts",
            "tests/lib/giftSeason.test.ts",
            "tests/lib/giftSeasonCopy.test.ts",
            "tests/lib/giftSizeHistory.test.ts",
            "tests/lib/giftSeasonTiers.test.ts",
            "tests/lib/giftRecipientNotice.test.ts",
            "tests/lib/giftSizesIncomplete.test.ts",
            "tests/lib/giftSignOff.test.ts",
          ],
          environment: "node",
          setupFiles: ["tests/setup/api.setup.ts"],
        },
      }),
    ],
  },
});
