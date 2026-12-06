import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { localDir, production } from "./config.js";
import { ensure } from "./rules.js";
const directory = path.resolve(
  process.env.ASSET_STORAGE_DIR || path.join(localDir, "assets"),
);
const bucket = process.env.S3_BUCKET;
if (production && !bucket && !process.env.ASSET_STORAGE_DIR)
  throw new Error(
    "Configure um bucket privado ou um volume privado persistente para assets.",
  );
const s3 = bucket
  ? new S3Client({
      region: process.env.S3_REGION || "us-east-1",
      endpoint: process.env.S3_ENDPOINT,
      forcePathStyle:
        process.env.S3_FORCE_PATH_STYLE === undefined
          ? !!process.env.S3_ENDPOINT
          : process.env.S3_FORCE_PATH_STYLE === "true",
    })
  : null;
function filePath(key: string) {
  ensure(
    /^[a-f\d-]+\.webp$/.test(key),
    400,
    "INVALID_ASSET",
    "Arquivo inválido.",
  );
  const resolved = path.resolve(directory, key);
  ensure(
    path.dirname(resolved) === directory,
    400,
    "INVALID_ASSET",
    "Arquivo inválido.",
  );
  return resolved;
}
export const storage = {
  async put(key: string, data: Buffer) {
    if (s3)
      await s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: data,
          ContentType: "image/webp",
          CacheControl: "private, no-store",
        }),
      );
    else {
      await mkdir(directory, { recursive: true });
      await writeFile(filePath(key), data, { mode: 0o600 });
    }
  },
  async get(key: string) {
    if (s3) {
      const result = await s3.send(
        new GetObjectCommand({ Bucket: bucket, Key: key }),
      );
      ensure(result.Body, 404, "NOT_FOUND", "Arquivo não encontrado.");
      return Buffer.from(await result.Body.transformToByteArray());
    }
    return readFile(filePath(key));
  },
  async remove(key: string) {
    if (s3)
      await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    else {
      try {
        await unlink(filePath(key));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
    }
  },
};
