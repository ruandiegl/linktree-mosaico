import { Router } from "express";
import multer from "multer";
import sharp from "sharp";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { db, transaction } from "./config.js";
import { requireAuth, portal, hash, audit } from "./auth.js";
import { ensure, AppError, id } from "./rules.js";
import { orgId, memberId, adminRoles, editorRoles } from "./domain.js";
import { storage } from "./storage.js";
import { assetReferences } from "./asset-references.js";
import { encryptPayload } from "./mail.js";
export const files = Router();
files.use("/assets", requireAuth, portal);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 2 },
});
files.post("/assets", upload.single("file"), async (req, res) => {
  const purpose = z
    .enum([
      "PERSONAL_ICON",
      "PERSONAL_BACKGROUND",
      "CORPORATE_ICON",
      "CORPORATE_BACKGROUND",
      "CORPORATE_LOGO",
    ])
    .parse(req.body.purpose);
  const personal = purpose.startsWith("PERSONAL");
  ensure(
    personal ||
      (["CORPORATE_ICON", "CORPORATE_LOGO"].includes(purpose)
        ? editorRoles
        : adminRoles
      ).includes(req.auth!.membership!.role),
    403,
    "FORBIDDEN",
    "Você não pode alterar esta imagem corporativa.",
  );
  ensure(req.file, 400, "MISSING_FILE", "Escolha uma imagem.");
  ensure(
    req.file.size <= (purpose.endsWith("BACKGROUND") ? 5 : 2) * 1024 * 1024,
    413,
    "FILE_TOO_LARGE",
    "Esta imagem ultrapassa o tamanho permitido.",
  );
  let converted: Buffer;
  try {
    const image = sharp(req.file.buffer, { limitInputPixels: 16000000 });
    const metadata = await image.metadata();
    ensure(
      metadata.format &&
        ["png", "jpeg", "webp"].includes(metadata.format) &&
        req.file.mimetype === `image/${metadata.format}`,
      400,
      "INVALID_IMAGE",
      "Envie uma imagem PNG, JPEG ou WebP válida.",
    );
    converted = await image.rotate().webp({ quality: 85 }).toBuffer();
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(
      400,
      "INVALID_IMAGE",
      "O arquivo não é uma imagem válida ou excede a resolução permitida.",
    );
  }
  const keyHeader = req.get("idempotency-key");
  ensure(
    !keyHeader || keyHeader.length <= 128,
    400,
    "INVALID_KEY",
    "Chave de operação inválida.",
  );
  const digest = keyHeader
    ? hash(`${req.auth!.userId}:${purpose}:${keyHeader}`)
    : undefined;
  const key = `${digest || randomUUID()}.webp`;
  const asset = await transaction(async (tx) => {
    const existing = await tx.asset.findUnique({ where: { storageKey: key } });
    if (existing) return existing;
    const saved = await tx.asset.create({
      data: {
        organizationId: orgId(req),
        ownerMembershipId: personal ? memberId(req) : null,
        storageKey: key,
        mimeType: "image/webp",
        size: converted.length,
        purpose,
      },
    });
    await storage.put(key, converted);
    if (!personal)
      await audit(tx, req, "asset.corporate.created", "Asset", saved.id);
    return saved;
  });
  res.status(201).json({
    id: asset.id,
    mimeType: asset.mimeType,
    size: asset.size,
    purpose: asset.purpose,
  });
});
files.get("/assets/:id", async (req, res) => {
  const asset = await db.asset.findFirst({
    where: {
      id: id.parse(req.params.id),
      organizationId: orgId(req),
      OR: [{ ownerMembershipId: null }, { ownerMembershipId: memberId(req) }],
    },
  });
  ensure(asset, 404, "NOT_FOUND", "Arquivo não encontrado.");
  try {
    const content = await storage.get(asset.storageKey);
    res.setHeader("Content-Type", asset.mimeType);
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Vary", "Cookie");
    res.send(content);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT")
      throw new AppError(404, "NOT_FOUND", "Arquivo não encontrado.");
    throw error;
  }
});
files.delete("/assets/:id", async (req, res) => {
  const targetId = id.parse(req.params.id);
  await transaction(async (tx) => {
    const asset = await tx.asset.findFirst({
      where: {
        id: targetId,
        organizationId: orgId(req),
        OR: [{ ownerMembershipId: null }, { ownerMembershipId: memberId(req) }],
      },
    });
    ensure(asset, 404, "NOT_FOUND", "Arquivo não encontrado.");
    ensure(
      asset.ownerMembershipId ||
        (asset.purpose === "CORPORATE_ICON"
          ? editorRoles
          : adminRoles
        ).includes(req.auth!.membership!.role),
      403,
      "FORBIDDEN",
      "Você não pode remover esta imagem.",
    );
    const used = await assetReferences(tx, orgId(req), asset.id);
    ensure(
      !used,
      409,
      "ASSET_IN_USE",
      "Remova as referências a esta imagem antes de excluí-la.",
    );
    await tx.asset.delete({ where: { id: asset.id } });
    await tx.outboxMessage.create({
      data: {
        organizationId: orgId(req),
        kind: "ASSET_DELETE",
        idempotencyKey: `asset-delete:${asset.id}`,
        encryptedPayload: encryptPayload({ storageKey: asset.storageKey }),
      },
    });
    if (!asset.ownerMembershipId)
      await audit(tx, req, "asset.corporate.deleted", "Asset", asset.id);
  });
  res.json({ ok: true });
});
