import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { root, compose, run } from "./docker-shared.js";

const command = process.argv[2];
try {
  if (command === "prepare") {
    const file = path.join(root, ".env.docker.local");
    if (!existsSync(file))
      writeFileSync(
        file,
        `POSTGRES_PASSWORD=${randomBytes(32).toString("hex")}\nAPP_PORT=5174\n`,
        { mode: 0o600, flag: "wx" },
      );
    mkdirSync(path.join(root, ".local", "docker"), { recursive: true });
    await compose(["config", "--quiet"]);
    console.log(
      "Ambiente Docker local preparado; arquivos existentes preservados.",
    );
  } else if (command === "test") {
    const args = [
      "compose",
      "--project-name",
      `mosaico-linktree-tests-${process.pid}`,
      "-f",
      "compose.test.yaml",
    ];
    const env = { TEST_DB_PASSWORD: randomBytes(24).toString("hex") };
    try {
      await run(
        "docker",
        [
          ...args,
          "up",
          "--build",
          "--abort-on-container-exit",
          "--exit-code-from",
          "tests",
        ],
        { env },
      );
    } finally {
      await run("docker", [...args, "down", "--remove-orphans"], { env });
    }
  } else if (command === "up") {
    await compose(["up", "-d", "--wait", "api"]);
    await compose(["up", "-d", "--no-deps", "worker"]);
    const services = await compose(
      ["ps", "--status", "running", "--services"],
      { capture: true },
    );
    if (!services.split(/\r?\n/).includes("worker"))
      throw new Error("Worker não está em execução.");
  } else if (command === "down") await compose(["down"]);
  else if (command === "status") await compose(["ps", "--all"]);
  else if (command === "build") await compose(["build"]);
  else throw new Error("Use prepare, build, up, down, status ou test.");
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
