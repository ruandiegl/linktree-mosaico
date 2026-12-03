import { run } from "./docker-shared.js";

try {
  await run(process.execPath, [
    "node_modules/prisma/build/index.js",
    "migrate",
    "deploy",
  ]);
  await run(process.execPath, [
    "node_modules/tsx/dist/cli.mjs",
    "scripts/seed.ts",
  ]);
  await run(process.execPath, ["node_modules/vitest/vitest.mjs", "run"]);
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
