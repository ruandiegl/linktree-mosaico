import "dotenv/config";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { generateKeyPairSync, randomBytes } from "node:crypto";
import path from "node:path";
import { PrismaClient, Prisma } from "@prisma/client";

export const production = process.env.NODE_ENV === "production";
export const localDir = path.resolve(".local");
if (!production) {
  mkdirSync(localDir, { recursive: true });
  const file = path.join(localDir, "keys.json");
  if (!existsSync(file)) {
    const keys = generateKeyPairSync("rsa", {
      modulusLength: 2048,
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
      publicKeyEncoding: { type: "spki", format: "pem" },
    });
    writeFileSync(
      file,
      JSON.stringify({
        ...keys,
        cookieKey: randomBytes(32).toString("hex"),
        outboxKey: randomBytes(32).toString("hex"),
      }),
      { mode: 0o600 },
    );
  }
}
const dev = !production
  ? JSON.parse(readFileSync(path.join(localDir, "keys.json"), "utf8"))
  : {};
export const config = {
  origin: process.env.APP_ORIGIN || "http://localhost:5174",
  port: Number(process.env.PORT || 4310),
  privateKey:
    process.env.JWT_PRIVATE_KEY?.replaceAll("\\n", "\n") || dev.privateKey,
  publicKey:
    process.env.JWT_PUBLIC_KEY?.replaceAll("\\n", "\n") || dev.publicKey,
  cookieKey: process.env.COOKIE_SIGNING_KEY || dev.cookieKey,
  outboxKey: process.env.OUTBOX_ENCRYPTION_KEY || dev.outboxKey,
};
if (
  production &&
  (!config.privateKey ||
    !config.publicKey ||
    !config.cookieKey ||
    !config.outboxKey ||
    !config.origin.startsWith("https://"))
)
  throw new Error("Configure HTTPS e as chaves de produção.");
export const db = new PrismaClient();
// Each deployment has one public policy and support identity. Authenticated data
// continues to use the organization attached to the session.
export function deploymentOrganization() {
  return process.env.DEPLOYMENT_ORGANIZATION_ID
    ? db.organization.findUniqueOrThrow({
        where: { id: process.env.DEPLOYMENT_ORGANIZATION_ID },
      })
    : db.organization.findFirst({
        orderBy: [{ createdAt: "asc" }, { slug: "asc" }],
      });
}
export type Tx = Prisma.TransactionClient;
export async function transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await db.$transaction(fn, {
        isolationLevel: "Serializable",
        timeout: 15000,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034" &&
        attempt < 3
      )
        continue;
      throw error;
    }
  }
}
