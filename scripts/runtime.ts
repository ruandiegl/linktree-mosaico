import EmbeddedPostgres from "embedded-postgres";
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { createServer } from "node:net";
import "dotenv/config";

const test = process.argv[2] === "test";
const credentials = JSON.parse(readFileSync(".local/database.json", "utf8"));
const port = test
  ? await new Promise<number>((resolve) => {
      const socket = createServer();
      socket.listen(0, "127.0.0.1", () => {
        const address = socket.address();
        const selected =
          typeof address === "object" && address ? address.port : 0;
        socket.close(() => resolve(selected));
      });
    })
  : 5440;
const testRoot = path.resolve(".local/test-runs");
const runDir = path.resolve(testRoot, randomUUID());
const databaseDir = test
  ? path.join(runDir, "postgres")
  : path.resolve(".local/development-postgres");
const pg = new EmbeddedPostgres({
  databaseDir,
  ...credentials,
  port,
  persistent: true,
  authMethod: "scram-sha-256",
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  postgresFlags: ["-h", "127.0.0.1"],
  onLog: () => {},
  onError: (error: unknown) => {
    if (String(error).includes("FATAL")) console.error(String(error));
  },
});
if (!existsSync(path.join(databaseDir, "PG_VERSION"))) await pg.initialise();
const platform = process.platform === "win32" ? "windows" : process.platform;
const binaries = await import(`@embedded-postgres/${platform}-${process.arch}`);
const server = spawn(
  binaries.postgres,
  ["-D", databaseDir, "-p", String(port), "-h", "127.0.0.1"],
  { stdio: ["ignore", "ignore", "pipe"] },
);
await new Promise<void>((resolve, reject) => {
  server.stderr.on("data", (chunk) => {
    if (
      String(chunk).includes("database system is ready to accept connections")
    )
      resolve();
  });
  server.once("error", reject);
  server.once("exit", (code) =>
    reject(new Error(`PostgreSQL encerrou com código ${code}.`)),
  );
});
const client = pg.getPgClient();
await client.connect();
if (
  !(await client.query("SELECT 1 FROM pg_database WHERE datname = 'linktree'"))
    .rowCount
)
  await client.query("CREATE DATABASE linktree");
await client.end();
const env = {
  ...process.env,
  DATABASE_URL: `postgresql://${credentials.user}:${credentials.password}@127.0.0.1:${port}/linktree`,
  NODE_ENV: test ? "test" : "development",
  ...(test
    ? {
        ASSET_STORAGE_DIR: path.join(runDir, "assets"),
        MAIL_PREVIEW_DIR: path.join(runDir, "mail"),
        SEED_TEST_ORGANIZATION: "1",
        TEST_FIXTURE_FILE: path.join(runDir, "fixtures.json"),
      }
    : {}),
};
function run(args: string[], additionalEnv = {}) {
  return new Promise<number>((resolve) => {
    const child = spawn(process.execPath, args, {
      stdio: "inherit",
      env: { ...env, ...additionalEnv },
    });
    child.on("exit", (code) => resolve(code ?? 1));
    child.on("error", () => resolve(1));
  });
}
try {
  if (await run(["node_modules/prisma/build/index.js", "migrate", "deploy"]))
    throw new Error("Falha nas migrações.");
  if (
    await run(["node_modules/tsx/dist/cli.mjs", "scripts/seed.ts"], {
      NODE_ENV: "development",
    })
  )
    throw new Error("Falha no seed.");
  if (
    !test &&
    (await run(["node_modules/tsx/dist/cli.mjs", "scripts/seed-home-demo.ts"]))
  )
    throw new Error("Falha na página demonstrativa.");
  const code = test
    ? await run([
        "node_modules/vitest/vitest.mjs",
        "run",
        ...process.argv.slice(3),
      ])
    : await run([
        "node_modules/concurrently/dist/bin/concurrently.js",
        "-k",
        "-n",
        "api,web,worker",
        "tsx watch server/index.ts",
        "vite --host 127.0.0.1 --port 5174 --strictPort",
        "tsx watch server/worker.ts",
      ]);
  process.exitCode = code;
} finally {
  await new Promise<void>((resolve) => {
    const stop = spawn(
      binaries.pg_ctl,
      ["-D", databaseDir, "-m", "fast", "-w", "stop"],
      { stdio: "ignore" },
    );
    stop.on("exit", () => resolve());
    stop.on("error", () => {
      server.kill();
      resolve();
    });
  });
  if (
    test &&
    server.exitCode !== null &&
    runDir.startsWith(testRoot + path.sep) &&
    path.dirname(runDir) === testRoot
  )
    await rm(runDir, { recursive: true, force: true, maxRetries: 3 });
}
