import nodemailer from "nodemailer";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { db, transaction, localDir, production } from "./config.js";
import { decryptPayload, encryptPayload } from "./mail.js";
import { hash } from "./auth.js";
import { storage } from "./storage.js";
import { assetReferences } from "./asset-references.js";

const previewDirectory = path.resolve(
  process.env.MAIL_PREVIEW_DIR || path.join(localDir, "mail"),
);
async function deliver(
  payload: { to: string; url: string; organization: string },
  messageId: string,
) {
  const preview =
    process.env.NODE_ENV === "test" || process.env.MAIL_MODE !== "smtp";
  if (preview) {
    if (production)
      throw new Error(
        "Email de produção exige MAIL_MODE=smtp e um provedor configurado.",
      );
    await mkdir(previewDirectory, { recursive: true });
    await writeFile(
      path.join(previewDirectory, `${messageId}.json`),
      JSON.stringify(payload),
      { mode: 0o600 },
    );
  } else {
    if (!process.env.SMTP_URL || !process.env.MAIL_FROM)
      throw new Error("Configure SMTP_URL e MAIL_FROM.");
    const endpoint = new URL(process.env.SMTP_URL);
    if (!["smtp:", "smtps:"].includes(endpoint.protocol))
      throw new Error("Protocolo SMTP inválido.");
    const transport = nodemailer.createTransport({
      host: endpoint.hostname,
      port: Number(
        endpoint.port || (endpoint.protocol === "smtps:" ? 465 : 587),
      ),
      secure: endpoint.protocol === "smtps:",
      requireTLS: endpoint.protocol !== "smtps:",
      ...(endpoint.username
        ? {
            auth: {
              user: decodeURIComponent(endpoint.username),
              pass: decodeURIComponent(endpoint.password),
            },
          }
        : {}),
      disableFileAccess: true,
      disableUrlAccess: true,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 30000,
    });
    await transport.sendMail({
      from: process.env.MAIL_FROM,
      to: payload.to,
      subject: "Seu convite para o portal da empresa",
      text: `${payload.organization}\n\nAbra seu convite: ${payload.url}\n\nA senha inicial será fornecida pela equipe técnica, pelo canal seguro. O convite vale por 72 horas.`,
      messageId: `<${messageId}@mosaico-links>`,
    });
  }
}
async function processOne() {
  const job = await transaction(async (tx) => {
    const current = await tx.outboxMessage.findFirst({
      where: {
        status: { in: ["PENDING", "PROCESSING"] },
        nextAttemptAt: { lte: new Date() },
      },
      orderBy: { createdAt: "asc" },
    });
    if (!current) return null;
    return tx.outboxMessage.update({
      where: { id: current.id },
      data: {
        status: "PROCESSING",
        attempts: { increment: 1 },
        nextAttemptAt: new Date(Date.now() + 60000),
      },
    });
  });
  if (!job) return false;
  try {
    const payload = decryptPayload(job.encryptedPayload);
    if (job.kind === "INVITE") {
      const invitation = await db.invite.findUnique({
        where: { id: payload.inviteId },
      });
      if (
        invitation?.status === "PENDING" &&
        invitation.expiresAt > new Date() &&
        invitation.tokenHash === hash(payload.token)
      )
        await deliver(payload, job.id);
    } else if (job.kind === "ASSET_DELETE")
      await storage.remove(payload.storageKey);
    else throw new Error("Tipo de mensagem desconhecido.");
    await db.outboxMessage.update({
      where: { id: job.id },
      data: { status: "SENT", sentAt: new Date(), encryptedPayload: "" },
    });
  } catch {
    await db.outboxMessage.update({
      where: { id: job.id },
      data: {
        status: job.attempts >= 8 ? "FAILED" : "PENDING",
        nextAttemptAt: new Date(
          Date.now() + Math.min(3600000, 2 ** job.attempts * 1000),
        ),
      },
    });
    console.error(
      JSON.stringify({
        event: "outbox.delivery.failed",
        messageId: job.id,
        attempt: job.attempts,
      }),
    );
  }
  return true;
}
async function retention() {
  const ago = (days: number) => new Date(Date.now() - days * 86400000);
  await transaction(async (tx) => {
    await tx.session.deleteMany({
      where: {
        OR: [{ expiresAt: { lt: ago(1) } }, { revokedAt: { lt: ago(1) } }],
      },
    });
    await tx.invite.updateMany({
      where: { status: "PENDING", expiresAt: { lte: new Date() } },
      data: { status: "EXPIRED", version: { increment: 1 } },
    });
    await tx.outboxMessage.deleteMany({
      where: { status: "SENT", sentAt: { lt: ago(7) } },
    });
    await tx.auditEvent.deleteMany({ where: { createdAt: { lt: ago(180) } } });
    const expired = await tx.membership.findMany({
      where: {
        OR: [
          { status: "SUSPENDED", suspendedAt: { lt: ago(30) } },
          { user: { status: "DISABLED", disabledAt: { lt: ago(30) } } },
        ],
      },
      select: { id: true },
      take: 50,
    });
    for (const member of expired) {
      const assets = await tx.asset.findMany({
        where: { ownerMembershipId: member.id },
      });
      for (const asset of assets)
        await tx.outboxMessage.upsert({
          where: { idempotencyKey: `asset-delete:${asset.id}` },
          update: {},
          create: {
            organizationId: asset.organizationId,
            kind: "ASSET_DELETE",
            idempotencyKey: `asset-delete:${asset.id}`,
            encryptedPayload: encryptPayload({ storageKey: asset.storageKey }),
          },
        });
      await tx.asset.deleteMany({ where: { ownerMembershipId: member.id } });
      await tx.dashboardItem.deleteMany({
        where: { dashboard: { membershipId: member.id } },
      });
      await tx.dashboard.deleteMany({ where: { membershipId: member.id } });
      await tx.personalLink.deleteMany({
        where: { ownerMembershipId: member.id },
      });
      await tx.tag.deleteMany({ where: { ownerMembershipId: member.id } });
    }
    const candidates = await tx.asset.findMany({
      where: { createdAt: { lt: ago(1) } },
      orderBy: { createdAt: "asc" },
      take: 100,
    });
    for (const asset of candidates)
      if (!(await assetReferences(tx, asset.organizationId, asset.id))) {
        await tx.outboxMessage.upsert({
          where: { idempotencyKey: `asset-delete:${asset.id}` },
          update: {},
          create: {
            organizationId: asset.organizationId,
            kind: "ASSET_DELETE",
            idempotencyKey: `asset-delete:${asset.id}`,
            encryptedPayload: encryptPayload({ storageKey: asset.storageKey }),
          },
        });
        await tx.asset.delete({ where: { id: asset.id } });
      }
    const replacements = await tx.cookieConsent.findMany({
      where: { supersedesId: { not: null }, decidedAt: { lt: ago(180) } },
      select: { supersedesId: true },
    });
    if (replacements.length)
      await tx.cookieConsent.deleteMany({
        where: {
          id: { in: replacements.map((choice) => choice.supersedesId!) },
        },
      });
    await tx.cookieConsent.deleteMany({
      where: { action: "WITHDRAWN", decidedAt: { lt: ago(180) } },
    });
  });
}
let stopping = false;
process.on("SIGINT", () => {
  stopping = true;
});
process.on("SIGTERM", () => {
  stopping = true;
});
let lastRetention = 0;
try {
  do {
    let processed = 0;
    while (processed < 20 && (await processOne())) processed++;
    if (Date.now() - lastRetention > 3600000) {
      await retention();
      lastRetention = Date.now();
    }
    if (process.argv.includes("--once")) {
      console.log(JSON.stringify({ processed }));
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 5000));
  } while (!stopping);
} finally {
  await db.$disconnect();
}
