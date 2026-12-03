import { Router, type Request } from "express";
import { transaction, type Tx } from "./config.js";
import { audit } from "./auth.js";
import {
  adminRoles,
  editorRoles,
  ensureDashboard,
  memberId,
  orgId,
} from "./domain.js";
import { ensure, id } from "./rules.js";
import {
  memberAccountDeleteSchema,
  memberAccountStatusSchema,
} from "./account-inputs.js";
import { assetReferences } from "./asset-references.js";
import { encryptPayload } from "./mail.js";

export function memberAccountUnavailableReason(
  actor: { userId: string; role: string; organizationId: string },
  target: {
    userId: string;
    role: string;
    user: { platformRole: string; memberships: { organizationId: string }[] };
  },
) {
  if (target.userId === actor.userId)
    return "Não é permitido desativar ou excluir a própria conta.";
  if (target.role === "OWNER")
    return "Transfira a propriedade antes de gerenciar esta conta.";
  if (target.user.platformRole !== "USER")
    return "Contas técnicas são gerenciadas pela equipe técnica.";
  if (target.role === "ADMIN" && actor.role !== "OWNER")
    return "Somente o proprietário pode gerenciar administradores.";
  if (
    target.user.memberships.some(
      (membership) => membership.organizationId !== actor.organizationId,
    )
  )
    return "Contas de mais de uma organização são gerenciadas pela equipe técnica.";
}

async function managedAccount(
  tx: Tx,
  req: Request,
  input: { version: number; confirmedTargetId: string },
) {
  const actor = await tx.membership.findFirst({
    where: {
      id: memberId(req),
      organizationId: orgId(req),
      status: "ACTIVE",
      role: { in: adminRoles },
      user: {
        status: "ACTIVE",
        credentialsVersion: req.auth!.user.credentialsVersion,
      },
      sessions: { some: { id: req.auth!.id, revokedAt: null } },
    },
  });
  ensure(
    actor,
    403,
    "FORBIDDEN",
    "Seu acesso administrativo mudou. Entre novamente.",
  );
  const target = await tx.membership.findFirst({
    where: { id: id.parse(req.params.id), organizationId: orgId(req) },
    include: { user: { include: { memberships: true } } },
  });
  ensure(target, 404, "NOT_FOUND", "Pessoa não encontrada nesta organização.");
  const blocked = memberAccountUnavailableReason(actor, target);
  ensure(!blocked, 403, "PROTECTED_ACCOUNT", blocked || "Conta protegida.");
  ensure(
    input.confirmedTargetId === target.userId,
    400,
    "CONFIRM_TARGET",
    "Confirme a conta que será alterada.",
  );
  ensure(
    input.version === target.version,
    409,
    "VERSION_CONFLICT",
    "O acesso mudou. Feche esta confirmação e abra a conta atualizada.",
  );
  return target;
}

async function reassignOfficialLinks(
  tx: Tx,
  req: Request,
  targetId: string,
  replacementId?: string,
) {
  if (
    !(await tx.catalogLink.count({
      where: { responsibleMembershipId: targetId },
    }))
  )
    return;
  const replacement = replacementId
    ? await tx.membership.findFirst({
        where: {
          id: replacementId,
          organizationId: orgId(req),
          status: "ACTIVE",
          role: { in: editorRoles },
          user: { status: "ACTIVE" },
        },
      })
    : null;
  ensure(
    replacement && replacement.id !== targetId,
    409,
    "REALLOCATION_REQUIRED",
    "Escolha outro responsável ativo para preservar os links oficiais.",
  );
  await tx.catalogLink.updateMany({
    where: { responsibleMembershipId: targetId },
    data: {
      responsibleMembershipId: replacement.id,
      version: { increment: 1 },
    },
  });
}

export const memberAccounts = Router();
memberAccounts.patch("/admin/members/:id/account-status", async (req, res) => {
  const input = memberAccountStatusSchema.parse(req.body);
  await transaction(async (tx) => {
    const target = await managedAccount(tx, req, input);
    if (input.status === "DISABLED")
      await reassignOfficialLinks(
        tx,
        req,
        target.id,
        input.replacementMembershipId,
      );
    await tx.user.update({
      where: { id: target.userId },
      data: {
        status: input.status,
        disabledAt: input.status === "DISABLED" ? new Date() : null,
        credentialsVersion: { increment: 1 },
      },
    });
    await tx.membership.update({
      where: { id: target.id },
      data: {
        status: input.status === "ACTIVE" ? "ACTIVE" : "SUSPENDED",
        suspendedAt: input.status === "DISABLED" ? new Date() : null,
        version: { increment: 1 },
      },
    });
    if (input.status === "ACTIVE") await ensureDashboard(tx, target.id);
    await tx.session.updateMany({
      where: { userId: target.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await audit(
      tx,
      req,
      "membership.account.status",
      "User",
      target.userId,
      input.reason,
      {
        status: input.status,
        membershipId: target.id,
      },
    );
  });
  res.json({ ok: true });
});

memberAccounts.delete("/admin/members/:id/account", async (req, res) => {
  const input = memberAccountDeleteSchema.parse(req.body);
  await transaction(async (tx) => {
    const target = await managedAccount(tx, req, input);
    ensure(
      input.confirmedEmail === target.user.emailNormalized,
      400,
      "CONFIRM_EMAIL",
      "Digite o email da conta para confirmar a exclusão.",
    );
    await reassignOfficialLinks(
      tx,
      req,
      target.id,
      input.replacementMembershipId,
    );
    await tx.dashboardItem.deleteMany({
      where: { dashboard: { membershipId: target.id } },
    });
    await tx.dashboard.deleteMany({ where: { membershipId: target.id } });
    await tx.personalLink.deleteMany({
      where: { ownerMembershipId: target.id },
    });
    await tx.tag.deleteMany({ where: { ownerMembershipId: target.id } });
    const assets = await tx.asset.findMany({
      where: { ownerMembershipId: target.id },
    });
    for (const asset of assets) {
      ensure(
        !(await assetReferences(tx, orgId(req), asset.id)),
        409,
        "ASSET_IN_USE",
        "Um arquivo pessoal ainda é usado fora deste espaço. Remova essa referência antes de excluir a conta.",
      );
      await tx.outboxMessage.upsert({
        where: { idempotencyKey: `asset-delete:${asset.id}` },
        update: {},
        create: {
          organizationId: orgId(req),
          kind: "ASSET_DELETE",
          idempotencyKey: `asset-delete:${asset.id}`,
          encryptedPayload: encryptPayload({ storageKey: asset.storageKey }),
        },
      });
      await tx.asset.delete({ where: { id: asset.id } });
    }
    await tx.invite.updateMany({
      where: {
        organizationId: orgId(req),
        emailNormalized: target.user.emailNormalized,
        status: "PENDING",
      },
      data: { status: "REVOKED", version: { increment: 1 } },
    });
    await tx.membership.delete({ where: { id: target.id } });
    await tx.user.delete({ where: { id: target.userId } });
    await audit(
      tx,
      req,
      "membership.account.deleted",
      "User",
      target.userId,
      input.reason,
      {
        membershipId: target.id,
      },
    );
  });
  res.json({ ok: true });
});
