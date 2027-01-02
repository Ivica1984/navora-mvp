import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// HD-3b-0 (brief docs/agents/briefs/HD-3b-0.md scope (6)): `npm run bench:planner`, the solver benchmark. Runs apart from
// the unit tests, so the runtime part (p95 over 20 repetitions) never lengthens `npm test`.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["tests/bench/planner/**/*.bench.test.ts"],
    testTimeout: 600_000,
  },
});
