import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  cpSync,
  readdirSync,
  lstatSync,
} from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { createConnection } from "node:net";
import { PrismaClient } from "@prisma/client";
import { root, run, compose } from "./docker-shared.js";

const postgresImage =
  "postgres:17-alpine@sha256:f9cf3e1f0066f0eb0c48707d864f0ac5941e9ff454a072077d97a4d278d07d73";
const backups = path.join(root, ".local", "docker", "backups");
const sha = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
type Table = { name: string; rows: number; hash: string };
type Manifest = {
  format: 1;
  createdAt: string;
  dumpHash: string;
  tables: Table[];
  files: Record<string, string>;
};
function identifier(name: string) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name))
    throw new Error("Nome de tabela inesperado.");
  return `"public"."${name}"`;
}
function tableQuery(name: string) {
  return `SELECT count(*)::int AS rows, md5(COALESCE(string_agg(to_jsonb(t)::text, '' ORDER BY t.id),'')) AS hash FROM ${identifier(name)} t`;
}
function inventory(directory: string, prefix = ""): Record<string, string> {
  const result: Record<string, string> = {};
  if (!existsSync(directory)) return result;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    const key = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (lstatSync(file).isSymbolicLink())
      throw new Error("Links simbólicos não são aceitos no backup.");
    if (entry.isDirectory()) Object.assign(result, inventory(file, key));
    else if (entry.isFile()) result[key] = sha(readFileSync(file));
  }
  return result;
}
async function portOpen(port: number) {
  return new Promise<boolean>((resolve) => {
    const socket = createConnection({ host: "127.0.0.1", port });
    const done = (value: boolean) => {
      socket.destroy();
      resolve(value);
    };
    socket.setTimeout(1000);
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
    socket.once("timeout", () => done(false));
  });
}
function backupDirectory(value: string) {
  const resolved = path.resolve(root, value);
  if (
    !resolved.startsWith(backups + path.sep) ||
    path.dirname(resolved) !== backups
  )
    throw new Error("Use uma cópia direta dentro de .local/docker/backups.");
  return resolved;
}
async function backupNative() {
  if ((await portOpen(5174)) || (await portOpen(4310)))
    throw new Error(
      "Pare a API/interface e o worker nativos antes de copiar o banco.",
    );
  const source = path.join(root, ".local", "development-postgres");
  if (readFileSync(path.join(source, "PG_VERSION"), "utf8").trim() !== "17")
    throw new Error("A origem deve ser PostgreSQL 17.");
  const credentials = JSON.parse(
    readFileSync(path.join(root, ".local", "database.json"), "utf8"),
  ) as { user: string; password: string };
  const keys = path.join(root, ".local", "keys.json");
  if (!existsSync(keys))
    throw new Error("Chaves originais ausentes; a cópia não pode recriá-las.");
  const directory = path.join(
    backups,
    new Date().toISOString().replaceAll(/[:.]/g, "-"),
  );
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const platform = process.platform === "win32" ? "windows" : process.platform;
  const binaries = await import(
    `@embedded-postgres/${platform}-${process.arch}`
  );
  let started = false;
  let client: PrismaClient | undefined;
  try {
    try {
      await run(binaries.pg_ctl, ["-D", source, "status"], {
        capture: true,
        quiet: true,
      });
    } catch {
      await run(
        binaries.pg_ctl,
        [
          "-D",
          source,
          "-l",
          path.join(directory, "source-postgres.log"),
          "-o",
          "-p 5440 -h 127.0.0.1",
          "-w",
          "start",
        ],
        { capture: true, quiet: true },
      );
      started = true;
    }
    client = new PrismaClient({
      datasourceUrl: `postgresql://${encodeURIComponent(credentials.user)}:${encodeURIComponent(credentials.password)}@127.0.0.1:5440/linktree?connect_timeout=5`,
    });
    const tables = await client.$transaction(
      async (tx) => {
        await tx.$executeRawUnsafe("SET LOCAL TIME ZONE 'UTC'");
        const names = await tx.$queryRawUnsafe<{ tablename: string }[]>(
          "SELECT tablename FROM pg_tables WHERE schemaname='public'",
        );
        const rows: Table[] = [];
        for (const name of names.map((row) => row.tablename).sort()) {
          const data = await tx.$queryRawUnsafe<
            { rows: number; hash: string }[]
          >(tableQuery(name));
          rows.push({ name, ...data[0] });
        }
        return rows;
      },
      { isolationLevel: "RepeatableRead", timeout: 30000 },
    );
    await run(
      "docker",
      [
        "run",
        "--rm",
        "--mount",
        `type=bind,source=${directory},target=/backup`,
        "-e",
        "PGPASSWORD",
        postgresImage,
        "pg_dump",
        "-h",
        "host.docker.internal",
        "-p",
        "5440",
        "-U",
        credentials.user,
        "-d",
        "linktree",
        "--format=custom",
        "--no-owner",
        "--no-acl",
        "--file=/backup/native.dump",
      ],
      {
        env: { PGPASSWORD: credentials.password, PGCONNECT_TIMEOUT: "5" },
        capture: true,
      },
    );
    const privateFiles = path.join(directory, "private");
    mkdirSync(privateFiles, { mode: 0o700 });
    cpSync(keys, path.join(privateFiles, "keys.json"));
    for (const name of ["assets", "mail"]) {
      const original = path.join(root, ".local", name);
      const destination = path.join(privateFiles, name);
      if (existsSync(original)) {
        inventory(original);
        cpSync(original, destination, { recursive: true });
      } else mkdirSync(destination, { mode: 0o700 });
    }
    const manifest: Manifest = {
      format: 1,
      createdAt: new Date().toISOString(),
      dumpHash: sha(readFileSync(path.join(directory, "native.dump"))),
      tables,
      files: inventory(privateFiles),
    };
    writeFileSync(
      path.join(directory, "manifest.json"),
      JSON.stringify(manifest, null, 2),
      { mode: 0o600, flag: "wx" },
    );
    console.log(
      JSON.stringify({
        event: "docker.backup.completed",
        directory: path.relative(root, directory),
        tables: tables.length,
        files: Object.keys(manifest.files).length,
      }),
    );
  } finally {
    await client?.$disconnect();
    if (started)
      await run(binaries.pg_ctl, ["-D", source, "-m", "fast", "-w", "stop"], {
        capture: true,
        quiet: true,
      });
  }
}
async function destinationInventory(tables: Table[]) {
  const sql =
    "SET TIME ZONE 'UTC';\n" +
    tables
      .map(
        (table) =>
          `SELECT json_build_object('name','${table.name}','rows',r.rows,'hash',r.hash) FROM (${tableQuery(table.name)}) r;`,
      )
      .join("\n");
  const output = await compose(
    [
      "exec",
      "-T",
      "db",
      "psql",
      "-U",
      "linktree",
      "-d",
      "linktree",
      "-X",
      "-qAt",
    ],
    { capture: true, input: sql },
  );
  return output
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line) as Table);
}
async function backupDocker() {
  const directory = path.join(
    backups,
    new Date().toISOString().replaceAll(/[:.]/g, "-"),
  );
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const running = (
    await compose(["ps", "--status", "running", "--services"], {
      capture: true,
    })
  )
    .split(/\r?\n/)
    .filter((service) => ["api", "worker"].includes(service));
  const temporary = `/tmp/linktree-backup-${Date.now()}.dump`;
  try {
    if (running.length) await compose(["stop", ...running]);
    const names = (
      await compose(
        [
          "exec",
          "-T",
          "db",
          "psql",
          "-U",
          "linktree",
          "-d",
          "linktree",
          "-X",
          "-Atqc",
          "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename",
        ],
        { capture: true },
      )
    )
      .split(/\r?\n/)
      .filter(Boolean)
      .sort();
    const tables = await destinationInventory(
      names.map((name) => ({ name, rows: 0, hash: "" })),
    );
    await compose(
      [
        "exec",
        "-T",
        "db",
        "pg_dump",
        "-U",
        "linktree",
        "-d",
        "linktree",
        "--format=custom",
        "--no-owner",
        "--no-acl",
        `--file=${temporary}`,
      ],
      { capture: true },
    );
    await compose(
      ["cp", `db:${temporary}`, path.join(directory, "native.dump")],
      { capture: true },
    );
    const files = path.join(directory, "private");
    mkdirSync(files, { mode: 0o700 });
    for (const name of ["assets", "mail"])
      mkdirSync(path.join(files, name), { mode: 0o700 });
    for (const [source, destination] of [
      ["/app/.local/keys.json", "keys.json"],
      ["/app/data/assets/.", "assets"],
      ["/app/data/mail/.", "mail"],
    ])
      await compose(["cp", `api:${source}`, path.join(files, destination)], {
        capture: true,
      });
    const manifest: Manifest = {
      format: 1,
      createdAt: new Date().toISOString(),
      dumpHash: sha(readFileSync(path.join(directory, "native.dump"))),
      tables,
      files: inventory(files),
    };
    writeFileSync(
      path.join(directory, "manifest.json"),
      JSON.stringify(manifest, null, 2),
      { mode: 0o600, flag: "wx" },
    );
    console.log(
      JSON.stringify({
        event: "docker.backup.completed",
        directory: path.relative(root, directory),
        tables: tables.length,
        files: Object.keys(manifest.files).length,
      }),
    );
  } finally {
    try {
      await compose(["exec", "-T", "db", "rm", "-f", "--", temporary], {
        capture: true,
      });
    } finally {
      if (running.includes("api"))
        await compose(["up", "-d", "--wait", "--no-recreate", "api"]);
      if (running.includes("worker")) await compose(["start", "worker"]);
    }
  }
}
async function restore(value: string) {
  const directory = backupDirectory(value);
  const manifest = JSON.parse(
    readFileSync(path.join(directory, "manifest.json"), "utf8"),
  ) as Manifest;
  if (
    manifest.format !== 1 ||
    sha(readFileSync(path.join(directory, "native.dump"))) !== manifest.dumpHash
  )
    throw new Error("Backup inválido ou incompleto.");
  const actualFiles = inventory(path.join(directory, "private"));
  if (JSON.stringify(actualFiles) !== JSON.stringify(manifest.files))
    throw new Error("Arquivos privados não conferem com o backup.");
  await compose(["up", "-d", "--wait", "db"]);
  const existing = await compose(
    [
      "exec",
      "-T",
      "db",
      "psql",
      "-U",
      "linktree",
      "-d",
      "linktree",
      "-X",
      "-Atqc",
      "SELECT count(*) FROM information_schema.tables WHERE table_schema='public'",
    ],
    { capture: true },
  );
  if (existing !== "0")
    throw new Error("O destino contém tabelas. Nenhum dado foi substituído.");
  await compose(["create", "api"]);
  const empty = await compose(
    [
      "run",
      "--rm",
      "--no-deps",
      "--entrypoint",
      "node",
      "api",
      "-e",
      "const fs=require('node:fs');for(const p of ['/app/.local','/app/data/assets','/app/data/mail'])if(fs.readdirSync(p).length)process.exit(2)",
    ],
    { capture: true },
  );
  void empty;
  await compose([
    "cp",
    path.join(directory, "native.dump"),
    "db:/tmp/linktree-import.dump",
  ]);
  await compose(
    [
      "exec",
      "-T",
      "db",
      "pg_restore",
      "-U",
      "linktree",
      "-d",
      "linktree",
      "--exit-on-error",
      "--single-transaction",
      "--no-owner",
      "--no-privileges",
      "/tmp/linktree-import.dump",
    ],
    { capture: true },
  );
  await compose(
    ["exec", "-T", "db", "rm", "-f", "--", "/tmp/linktree-import.dump"],
    { capture: true },
  );
  const target = await destinationInventory(manifest.tables);
  if (JSON.stringify(target) !== JSON.stringify(manifest.tables))
    throw new Error(
      "A integridade do banco restaurado não confere; origem preservada.",
    );
  for (const [source, destination] of [
    ["keys.json", "/app/.local/keys.json"],
    ["assets/.", "/app/data/assets"],
    ["mail/.", "/app/data/mail"],
  ]) {
    await compose(
      ["cp", path.join(directory, "private", source), `api:${destination}`],
      { capture: true },
    );
  }
  await compose(
    [
      "run",
      "--rm",
      "--no-deps",
      "--user",
      "0:0",
      "--entrypoint",
      "node",
      "api",
      "-e",
      `const fs=require('node:fs');function own(p){const s=fs.lstatSync(p);if(s.isSymbolicLink())throw Error('symlink');fs.chownSync(p,1000,1000);fs.chmodSync(p,s.isDirectory()?0o700:0o600);if(s.isDirectory())for(const n of fs.readdirSync(p))own(p+'/'+n)}for(const p of ['/app/.local','/app/data/assets','/app/data/mail'])own(p);`,
    ],
    { capture: true },
  );
  const keysHash = await compose(
    [
      "run",
      "--rm",
      "--no-deps",
      "--entrypoint",
      "node",
      "api",
      "-e",
      "console.log(require('node:crypto').createHash('sha256').update(require('node:fs').readFileSync('/app/.local/keys.json')).digest('hex'))",
    ],
    { capture: true },
  );
  if (keysHash !== manifest.files["keys.json"])
    throw new Error("As chaves copiadas não conferem.");
  writeFileSync(
    path.join(root, ".local", "docker", "import.json"),
    JSON.stringify(
      {
        backup: path.relative(root, directory),
        tables: target,
        keysVerified: true,
        importedAt: new Date().toISOString(),
      },
      null,
      2,
    ),
    { mode: 0o600 },
  );
  console.log(
    JSON.stringify({
      event: "docker.restore.verified",
      tables: target.length,
      files: Object.keys(manifest.files).length,
      keysVerified: true,
    }),
  );
}
try {
  if (process.argv[2] === "backup-native") await backupNative();
  else if (process.argv[2] === "backup") await backupDocker();
  else if (process.argv[2] === "restore" && process.argv[3])
    await restore(process.argv[3]);
  else
    throw new Error(
      "Use backup, backup-native ou restore .local/docker/backups/DIRETORIO.",
    );
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
