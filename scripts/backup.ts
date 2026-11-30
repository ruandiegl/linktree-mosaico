import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import { db } from "../server/config.js";
import { storage } from "../server/storage.js";

// Application-level recovery archive. PostgreSQL PITR remains the recommended
// production backup. Stop mutations and workers before copying the asset set.
const models = [
  "organization",
  "user",
  "membership",
  "invite",
  "catalogSection",
  "catalogLink",
  "personalLink",
  "dashboard",
  "dashboardSection",
  "dashboardItem",
  "tag",
  "linkTag",
  "asset",
  "auditEvent",
  "cookieConsent",
  "outboxMessage",
  "session",
] as const;
const [action, destination] = process.argv.slice(2);
if (!["create", "restore"].includes(action) || !destination)
  throw new Error("Uso: npm run backup -- create|restore DIRETORIO");
if (!/^[a-f\d]{64}$/i.test(process.env.BACKUP_ENCRYPTION_KEY || ""))
  throw new Error(
    "BACKUP_ENCRYPTION_KEY deve conter 32 bytes em hexadecimal, mantidos fora do backup.",
  );
const key = Buffer.from(process.env.BACKUP_ENCRYPTION_KEY!, "hex");
const directory = path.resolve(destination);
function seal(bytes: Buffer) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  cipher.setAAD(Buffer.from("MosaicoLinksBackup/v1"));
  const data = Buffer.concat([cipher.update(bytes), cipher.final()]);
  return Buffer.concat([Buffer.from("MLB1"), nonce, cipher.getAuthTag(), data]);
}
function open(bytes: Buffer) {
  if (bytes.subarray(0, 4).toString() !== "MLB1")
    throw new Error("Formato de backup inválido.");
  const cipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(4, 16));
  cipher.setAAD(Buffer.from("MosaicoLinksBackup/v1"));
  cipher.setAuthTag(bytes.subarray(16, 32));
  return Buffer.concat([cipher.update(bytes.subarray(32)), cipher.final()]);
}
const digest = (bytes: Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
async function migrationNames() {
  return (
    await db.$queryRawUnsafe<{ migration_name: string }[]>(
      'SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name',
    )
  ).map((row) => row.migration_name);
}
try {
  if (action === "create") {
    // Refuse to overwrite even an incomplete archive.
    await mkdir(directory, { recursive: false, mode: 0o700 });
    const snapshot = await db.$transaction(
      async (tx) => {
        const tables: Record<string, unknown[]> = {};
        for (const model of models)
          tables[model] = await (tx[model] as any).findMany();
        return tables;
      },
      { isolationLevel: "RepeatableRead", timeout: 120000 },
    );
    const assets: Record<string, string> = {};
    for (const asset of snapshot.asset as { storageKey: string }[]) {
      const bytes = await storage.get(asset.storageKey);
      assets[asset.storageKey] = digest(bytes);
      await writeFile(
        path.join(directory, asset.storageKey + ".enc"),
        seal(bytes),
        { flag: "wx", mode: 0o600 },
      );
    }
    const manifest = {
      format: 1,
      createdAt: new Date().toISOString(),
      migrations: await migrationNames(),
      tables: snapshot,
      assets,
    };
    // The archive becomes valid only after every referenced asset was copied.
    await writeFile(
      path.join(directory, "manifest.enc"),
      seal(gzipSync(JSON.stringify(manifest))),
      { flag: "wx", mode: 0o600 },
    );
    console.log(
      JSON.stringify({
        event: "backup.completed",
        tables: models.length,
        assets: Object.keys(assets).length,
        createdAt: manifest.createdAt,
      }),
    );
  } else {
    if (process.env.RESTORE_CONFIRM !== "EMPTY_DATABASE")
      throw new Error(
        "Restaure somente em banco vazio com RESTORE_CONFIRM=EMPTY_DATABASE.",
      );
    const manifest = JSON.parse(
      gunzipSync(
        open(await readFile(path.join(directory, "manifest.enc"))),
      ).toString(),
    );
    if (
      manifest.format !== 1 ||
      JSON.stringify(manifest.migrations) !==
        JSON.stringify(await migrationNames())
    )
      throw new Error(
        "Aplique exatamente as migrações do backup antes de restaurar.",
      );
    for (const model of models)
      if (await (db[model] as any).count())
        throw new Error(
          "O banco de destino deve estar vazio. Nenhum dado foi removido.",
        );
    // Authenticate and validate the entire archive before writing any data.
    for (const [storageKey, expected] of Object.entries(manifest.assets)) {
      if (!/^[a-f\d-]+\.webp$/.test(storageKey))
        throw new Error("Chave de asset inválida.");
      const bytes = open(
        await readFile(path.join(directory, storageKey + ".enc")),
      );
      if (digest(bytes) !== expected)
        throw new Error("Integridade de asset inválida.");
    }
    for (const storageKey of Object.keys(manifest.assets))
      await storage.put(
        storageKey,
        open(await readFile(path.join(directory, storageKey + ".enc"))),
      );
    await db.$transaction(
      async (tx) => {
        for (const model of models) {
          if (await (tx[model] as any).count())
            throw new Error("Destino alterado durante a restauração.");
          let rows = manifest.tables[model];
          if (!Array.isArray(rows))
            throw new Error("Tabela ausente no backup.");
          if (model === "session")
            rows = rows.map((row: any) => ({
              ...row,
              revokedAt: new Date().toISOString(),
            }));
          if (model === "invite")
            rows = rows.map((row: any) =>
              row.status === "PENDING"
                ? { ...row, status: "REVOKED", version: row.version + 1 }
                : row,
            );
          if (model === "outboxMessage")
            rows = rows.map((row: any) =>
              row.kind === "INVITE"
                ? { ...row, status: "FAILED", encryptedPayload: "" }
                : row,
            );
          for (let offset = 0; offset < rows.length; offset += 500)
            await (tx[model] as any).createMany({
              data: rows.slice(offset, offset + 500),
            });
        }
      },
      { isolationLevel: "Serializable", timeout: 120000 },
    );
    console.log(
      JSON.stringify({
        event: "restore.completed",
        snapshotAt: manifest.createdAt,
        sessionsRevoked: true,
        invitationsRevoked: true,
      }),
    );
  }
} finally {
  await db.$disconnect();
}
