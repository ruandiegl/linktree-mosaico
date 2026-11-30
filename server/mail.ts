import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { config } from "./config.js";
export function encryptPayload(value: unknown) {
  const iv = randomBytes(12);
  const cipher = createCipheriv(
    "aes-256-gcm",
    Buffer.from(config.outboxKey, "hex"),
    iv,
  );
  const text = Buffer.concat([
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final(),
  ]);
  return [
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    text.toString("base64url"),
  ].join(".");
}
export function decryptPayload(value: string) {
  const [iv, tag, text] = value.split(".");
  const cipher = createDecipheriv(
    "aes-256-gcm",
    Buffer.from(config.outboxKey, "hex"),
    Buffer.from(iv, "base64url"),
  );
  cipher.setAuthTag(Buffer.from(tag, "base64url"));
  return JSON.parse(
    Buffer.concat([
      cipher.update(Buffer.from(text, "base64url")),
      cipher.final(),
    ]).toString("utf8"),
  );
}
