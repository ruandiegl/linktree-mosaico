import { Router } from "express";
import { z } from "zod";
import argon2 from "argon2";
import { randomBytes, randomUUID } from "node:crypto";
import { deploymentOrganization, db, transaction, config } from "./config.js";
import {
  requireAuth,
  technical,
  recent,
  audit,
  hash,
  portal,
  roles,
  random,
} from "./auth.js";
import { id, ensure, version, themeSchema, validateTheme } from "./rules.js";
import {
  orgId,
  adminRoles,
  editorRoles,
  memberId,
  adminPage,
  ensureDashboard,
} from "./domain.js";
import { encryptPayload } from "./mail.js";
import {
  memberPasswordSchema,
  memberProvisionSchema,
} from "./account-inputs.js";
import {
  memberAccounts,
  memberAccountUnavailableReason,
} from "./member-accounts.js";

function passwordResetBlock(
  actor: { userId: string; role: string; organizationId: string },
  target: {
    userId: string;
    role: string;
    status: string;
    user: {
      platformRole: string;
      status: string;
      memberships: { organizationId: string }[];
    };
  },
) {
  if (target.userId === actor.userId)
    return "Use a gestão técnica para alterar sua própria senha.";
  if (target.role === "OWNER")
    return "A senha do proprietário é gerenciada pela equipe técnica.";
  if (target.user.platformRole !== "USER")
    return "As credenciais técnicas são gerenciadas pela equipe técnica.";
  if (target.role === "ADMIN" && actor.role !== "OWNER")
    return "Somente o proprietário pode redefinir a senha de administradores.";
  if (target.status !== "ACTIVE" || target.user.status !== "ACTIVE")
    return "Reative o acesso antes de redefinir a senha.";
  if (
    target.user.memberships.some(
      (membership) => membership.organizationId !== actor.organizationId,
    )
  )
    return "Contas de mais de uma organização são gerenciadas pela equipe técnica.";
}

export const administration = Router();
administration.use("/platform", requireAuth, technical);
administration.get("/platform/users", async (req, res) => {
  const q = String(req.query.q || "");
  const rows = await db.user.findMany({
    where: {
      OR: [
        { emailNormalized: { contains: q, mode: "insensitive" } },
        { displayName: { contains: q, mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      emailNormalized: true,
      displayName: true,
      status: true,
      platformRole: true,
      createdAt: true,
    },
    orderBy: [{ displayName: "asc" }, { id: "asc" }],
  });
  res.json(
    adminPage(
      rows,
      req.query,
      (row) => `${row.displayName} ${row.emailNormalized}`,
    ),
  );
});
administration.post("/platform/users", recent, async (req, res) => {
  const input = z
    .object({
      email: z.email().transform((value) => value.toLowerCase().trim()),
      name: z.string().trim().min(1).max(100),
      password: z.string().min(15).max(128).optional(),
      reason: z.string().trim().min(3).max(500),
    })
    .parse(req.body);
  const generated = input.password
    ? undefined
    : randomBytes(24).toString("base64url");
  const passwordHash = await argon2.hash(input.password || generated!);
  const operationKey = hash(req.get("idempotency-key") || randomUUID());
  const result = await transaction(async (tx) => {
    const previous = await tx.auditEvent.findFirst({
      where: {
        actorUserId: req.auth!.userId,
        action: "security.account.provisioned",
        safeChanges: { path: ["operationKey"], equals: operationKey },
      },
    });
    if (previous) return { id: previous.entityId, replayed: true };
    ensure(
      !(await tx.user.findUnique({ where: { emailNormalized: input.email } })),
      409,
      "ACCOUNT_EXISTS",
      "Esta conta já existe. Use a troca de senha, se necessário.",
    );
    const user = await tx.user.create({
      data: {
        emailNormalized: input.email,
        displayName: input.name,
        passwordHash,
        status: "PENDING_ACTIVATION",
        platformRole: "USER",
      },
    });
    await audit(
      tx,
      req,
      "security.account.provisioned",
      "User",
      user.id,
      input.reason,
      { operationKey },
    );
    return { id: user.id, replayed: false };
  });
  res.status(201).json({
    ...result,
    ...(generated && !result.replayed ? { generatedPassword: generated } : {}),
  });
});
administration.post(
  "/platform/users/:id/password",
  async (req, res) => {
    const userId = id.parse(req.params.id);
    const input = z
      .object({
        password: z.string().min(15).max(128).optional(),
        reason: z.string().trim().min(3).max(500),
        confirmedTargetId: id,
      })
      .parse(req.body);
    ensure(
      input.confirmedTargetId === userId,
      400,
      "CONFIRM_TARGET",
      "Confirme a conta que receberá a nova senha.",
    );
    const generated = input.password
      ? undefined
      : randomBytes(24).toString("base64url");
    const passwordHash = await argon2.hash(input.password || generated!);
    const operationKey = hash(req.get("idempotency-key") || randomUUID());
    const result = await transaction(async (tx) => {
      const target = await tx.user.findUnique({ where: { id: userId } });
      ensure(target, 404, "NOT_FOUND", "Conta não encontrada.");
      const previous = await tx.auditEvent.findFirst({
        where: {
          actorUserId: req.auth!.userId,
          action: "security.password.changed",
          entityId: userId,
          safeChanges: { path: ["operationKey"], equals: operationKey },
        },
      });
      if (previous) return { replayed: true };
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash, credentialsVersion: { increment: 1 } },
      });
      await tx.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await audit(
        tx,
        req,
        "security.password.changed",
        "User",
        userId,
        input.reason,
        { operationKey },
      );
      return { replayed: false };
    });
    res.setHeader("Cache-Control", "no-store");
    res.json({
      ok: true,
      ...result,
      ...(generated && !result.replayed
        ? { generatedPassword: generated }
        : {}),
    });
  },
);
administration.use("/admin", requireAuth, portal, roles(...adminRoles));
administration.use(memberAccounts);
administration.post("/admin/members", recent, async (req, res) => {
  const input = memberProvisionSchema.parse(req.body);
  const domains = req.auth!.membership!.organization.allowedEmailDomains;
  ensure(
    !domains.length || domains.includes(input.email.split("@")[1]),
    400,
    "EMAIL_DOMAIN",
    "O domínio deste email não está autorizado.",
  );
  const generated = input.password
    ? undefined
    : randomBytes(24).toString("base64url");
  const passwordHash = await argon2.hash(input.password || generated!);
  const saved = await transaction(async (tx) => {
    const actor = await tx.membership.findFirst({
      where: {
        id: memberId(req),
        organizationId: orgId(req),
        status: "ACTIVE",
        role: { in: adminRoles },
        user: { status: "ACTIVE" },
      },
    });
    ensure(
      actor,
      403,
      "FORBIDDEN",
      "Seu acesso administrativo mudou. Entre novamente.",
    );
    ensure(
      actor.role === "OWNER" || input.role !== "ADMIN",
      403,
      "FORBIDDEN",
      "Somente o proprietário pode criar administradores.",
    );
    ensure(
      !(await tx.user.findUnique({ where: { emailNormalized: input.email } })),
      409,
      "ACCOUNT_EXISTS",
      "Este email já possui uma conta. Use o convite para associar uma conta existente.",
    );
    const user = await tx.user.create({
      data: {
        emailNormalized: input.email,
        displayName: input.name,
        passwordHash,
        status: "ACTIVE",
        platformRole: "USER",
      },
    });
    const member = await tx.membership.create({
      data: { organizationId: orgId(req), userId: user.id, role: input.role },
    });
    await ensureDashboard(tx, member.id);
    await audit(
      tx,
      req,
      "membership.account.created",
      "Membership",
      member.id,
      input.reason,
      { userId: user.id, role: input.role },
    );
    return { id: member.id, userId: user.id };
  });
  res
    .status(201)
    .json({ ...saved, ...(generated ? { generatedPassword: generated } : {}) });
});
administration.post("/admin/members/:id/password", async (req, res) => {
  const targetId = id.parse(req.params.id);
  const input = memberPasswordSchema.parse(req.body);
  const generated = input.password
    ? undefined
    : randomBytes(24).toString("base64url");
  const passwordHash = await argon2.hash(input.password || generated!);
  await transaction(async (tx) => {
    const actor = await tx.membership.findFirst({
      where: {
        id: memberId(req),
        organizationId: orgId(req),
        status: "ACTIVE",
        role: { in: adminRoles },
        user: { status: "ACTIVE" },
      },
    });
    ensure(
      actor,
      403,
      "FORBIDDEN",
      "Seu acesso administrativo mudou. Entre novamente.",
    );
    const target = await tx.membership.findFirst({
      where: { id: targetId, organizationId: orgId(req) },
      include: {
        user: {
          select: {
            platformRole: true,
            status: true,
            memberships: { select: { organizationId: true } },
          },
        },
      },
    });
    ensure(
      target,
      404,
      "NOT_FOUND",
      "Pessoa não encontrada nesta organização.",
    );
    const blocked = passwordResetBlock(actor, target);
    ensure(!blocked, 403, "PROTECTED_ACCOUNT", blocked || "Conta protegida.");
    ensure(
      input.confirmedTargetId === target.userId,
      400,
      "CONFIRM_TARGET",
      "Confirme a conta que receberá a nova senha.",
    );
    await tx.user.update({
      where: { id: target.userId },
      data: { passwordHash, credentialsVersion: { increment: 1 } },
    });
    await tx.session.updateMany({
      where: { userId: target.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await audit(
      tx,
      req,
      "membership.password.changed",
      "User",
      target.userId,
      input.reason,
    );
  });
  res.json({
    ok: true,
    ...(generated ? { generatedPassword: generated } : {}),
  });
});
administration.get("/admin/members", async (req, res) => {
  const rows = await db.membership.findMany({
    where: { organizationId: orgId(req) },
    include: {
      user: {
        select: {
          id: true,
          displayName: true,
          emailNormalized: true,
          status: true,
          platformRole: true,
          memberships: { select: { organizationId: true } },
        },
      },
    },
    orderBy: { id: "asc" },
  });
  const people = rows.map(({ user, ...member }) => {
    const accountUnavailable = memberAccountUnavailableReason(
      req.auth!.membership!,
      { ...member, user },
    );
    const unavailable = passwordResetBlock(req.auth!.membership!, {
      ...member,
      user,
    });
    return {
      ...member,
      user: {
        id: user.id,
        displayName: user.displayName,
        emailNormalized: user.emailNormalized,
        status: user.status,
      },
      canResetPassword: !unavailable,
      passwordResetUnavailableReason: unavailable,
      canManageAccount: !accountUnavailable,
      accountManagementUnavailableReason: accountUnavailable,
    };
  });
  if (req.query.eligible === "true")
    return res.json({
      data: people.filter(
        (row) =>
          row.status === "ACTIVE" &&
          row.user.status === "ACTIVE" &&
          editorRoles.includes(row.role),
      ),
    });
  res.json(
    adminPage(
      people,
      req.query,
      (row) => row.user.displayName + " " + row.user.emailNormalized,
    ),
  );
});
administration.get("/admin/invites", async (req, res) => {
  const rows = await db.invite.findMany({
    where: { organizationId: orgId(req) },
    select: {
      id: true,
      emailNormalized: true,
      role: true,
      status: true,
      expiresAt: true,
      version: true,
      createdAt: true,
    },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
  });
  res.json(adminPage(rows, req.query, (row) => row.emailNormalized));
});
administration.post("/admin/invites", async (req, res) => {
  const input = z
    .object({
      email: z.email().transform((x) => x.toLowerCase().trim()),
      role: z.enum(["MEMBER", "EDITOR"]),
    })
    .parse(req.body);
  const domains = req.auth!.membership!.organization.allowedEmailDomains;
  ensure(
    !domains.length || domains.includes(input.email.split("@")[1]),
    400,
    "EMAIL_DOMAIN",
    "O domínio deste email não está autorizado.",
  );
  const token = random();
  const operationKey = hash(
    `${req.auth!.userId}:${req.get("idempotency-key") || randomUUID()}`,
  );
  const invite = await transaction(async (tx) => {
    const replay = await tx.outboxMessage.findUnique({
      where: { idempotencyKey: operationKey },
    });
    if (replay) {
      const previous = await tx.auditEvent.findFirst({
        where: {
          actorUserId: req.auth!.userId,
          action: "invite.created",
          safeChanges: { path: ["operationKey"], equals: operationKey },
        },
      });
      if (previous)
        return tx.invite.findUniqueOrThrow({
          where: { id: previous.entityId },
        });
    }
    const member = await tx.membership.findFirst({
      where: {
        organizationId: orgId(req),
        user: { emailNormalized: input.email },
      },
    });
    ensure(
      !member,
      409,
      "ALREADY_MEMBER",
      "Este email já pertence à organização.",
    );
    await tx.invite.updateMany({
      where: {
        organizationId: orgId(req),
        emailNormalized: input.email,
        status: "PENDING",
        expiresAt: { lte: new Date() },
      },
      data: { status: "EXPIRED", version: { increment: 1 } },
    });
    ensure(
      !(await tx.invite.findFirst({
        where: {
          organizationId: orgId(req),
          emailNormalized: input.email,
          status: "PENDING",
        },
      })),
      409,
      "INVITE_EXISTS",
      "Já existe um convite pendente. Use reenviar.",
    );
    const saved = await tx.invite.create({
      data: {
        organizationId: orgId(req),
        emailNormalized: input.email,
        role: input.role,
        tokenHash: hash(token),
        expiresAt: new Date(Date.now() + 72 * 3600000),
        createdById: req.auth!.userId,
      },
    });
    await tx.outboxMessage.create({
      data: {
        organizationId: orgId(req),
        kind: "INVITE",
        idempotencyKey: operationKey,
        encryptedPayload: encryptPayload({
          to: input.email,
          inviteId: saved.id,
          token,
          url: `${config.origin}/convite#${token}`,
          organization: req.auth!.membership!.organization.name,
        }),
      },
    });
    await audit(tx, req, "invite.created", "Invite", saved.id, "", {
      operationKey,
    });
    return saved;
  });
  res.status(201).json({
    id: invite.id,
    emailNormalized: invite.emailNormalized,
    role: invite.role,
    status: invite.status,
    expiresAt: invite.expiresAt,
    version: invite.version,
  });
});
for (const action of ["resend", "revoke"])
  administration.post(`/admin/invites/:id/${action}`, async (req, res) => {
    const input = z.object({ version }).parse(req.body);
    const inviteId = id.parse(req.params.id);
    const token = random();
    await transaction(async (tx) => {
      const invite = await tx.invite.findFirst({
        where: { id: inviteId, organizationId: orgId(req) },
      });
      ensure(invite, 404, "NOT_FOUND", "Convite não encontrado.");
      ensure(
        invite.version === input.version && invite.status !== "ACCEPTED",
        409,
        "CONFLICT",
        "O convite mudou ou já foi aceito.",
      );
      await tx.invite.update({
        where: { id: invite.id },
        data: {
          status: action === "revoke" ? "REVOKED" : "PENDING",
          version: { increment: 1 },
          ...(action === "resend"
            ? {
                tokenHash: hash(token),
                expiresAt: new Date(Date.now() + 72 * 3600000),
              }
            : {}),
        },
      });
      if (action === "resend")
        await tx.outboxMessage.create({
          data: {
            organizationId: orgId(req),
            kind: "INVITE",
            idempotencyKey: hash(req.get("idempotency-key") || randomUUID()),
            encryptedPayload: encryptPayload({
              to: invite.emailNormalized,
              inviteId,
              token,
              url: `${config.origin}/convite#${token}`,
              organization: req.auth!.membership!.organization.name,
            }),
          },
        });
      await audit(tx, req, `invite.${action}`, "Invite", invite.id);
    });
    res.json({ ok: true });
  });
administration.patch("/admin/members/:id", async (req, res) => {
  const input = z
    .object({
      version,
      role: z.enum(["MEMBER", "EDITOR", "ADMIN"]).optional(),
      status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
      replacementMembershipId: id.optional(),
    })
    .parse(req.body);
  const targetId = id.parse(req.params.id);
  await transaction(async (tx) => {
    const target = await tx.membership.findFirst({
      where: { id: targetId, organizationId: orgId(req) },
    });
    ensure(target, 404, "NOT_FOUND", "Associação não encontrada.");
    ensure(
      target.id !== memberId(req) && target.role !== "OWNER",
      403,
      "PROTECTED_MEMBER",
      "Não é permitido alterar seu próprio papel ou suspender o proprietário.",
    );
    ensure(
      req.auth!.membership!.role === "OWNER" ||
        (target.role !== "ADMIN" && input.role !== "ADMIN"),
      403,
      "FORBIDDEN",
      "Somente o proprietário pode gerenciar administradores.",
    );
    ensure(
      target.version === input.version,
      409,
      "VERSION_CONFLICT",
      "O acesso mudou. Atualize a página.",
    );
    if (input.status === "SUSPENDED" || input.role === "MEMBER") {
      const count = await tx.catalogLink.count({
        where: { responsibleMembershipId: target.id },
      });
      if (count) {
        const replacement = input.replacementMembershipId
          ? await tx.membership.findFirst({
              where: {
                id: input.replacementMembershipId,
                organizationId: orgId(req),
                status: "ACTIVE",
                role: { in: editorRoles },
                user: { status: "ACTIVE" },
              },
            })
          : null;
        ensure(
          replacement && replacement.id !== target.id,
          409,
          "REALLOCATION_REQUIRED",
          "Realocar os links oficiais para outro editor ativo é obrigatório.",
        );
        await tx.catalogLink.updateMany({
          where: { responsibleMembershipId: target.id },
          data: {
            responsibleMembershipId: replacement.id,
            version: { increment: 1 },
          },
        });
      }
    }
    await tx.membership.update({
      where: { id: target.id },
      data: {
        role: input.role,
        status: input.status,
        suspendedAt:
          input.status === "SUSPENDED"
            ? new Date()
            : input.status === "ACTIVE"
              ? null
              : undefined,
        version: { increment: 1 },
      },
    });
    if (input.status === "ACTIVE") await ensureDashboard(tx, target.id);
    if (input.status === "SUSPENDED" || input.role)
      await tx.session.updateMany({
        where: { membershipId: target.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    await audit(tx, req, "membership.updated", "Membership", target.id, "", {
      role: input.role || target.role,
      status: input.status || target.status,
    });
  });
  res.json({ ok: true });
});
administration.patch("/platform/users/:id/status", recent, async (req, res) => {
  const input = z
    .object({
      status: z.enum(["ACTIVE", "DISABLED"]),
      reason: z.string().trim().min(3).max(500),
      replacementMembershipId: id.optional(),
    })
    .parse(req.body);
  const userId = id.parse(req.params.id);
  await transaction(async (tx) => {
    const target = await tx.user.findUnique({
      where: { id: userId },
      include: { memberships: true },
    });
    ensure(target, 404, "NOT_FOUND", "Conta não encontrada.");
    if (input.status === "DISABLED") {
      ensure(
        !target.memberships.some(
          (member) => member.role === "OWNER" && member.status === "ACTIVE",
        ),
        409,
        "OWNER_TRANSFER_REQUIRED",
        "Transfira a propriedade antes de desativar esta conta.",
      );
      if (target.platformRole === "DEVELOPER_ADMIN")
        ensure(
          (await tx.user.count({
            where: {
              platformRole: "DEVELOPER_ADMIN",
              status: "ACTIVE",
              id: { not: userId },
            },
          })) > 0,
          409,
          "LAST_DEVELOPER",
          "O último programador ativo não pode ser desativado.",
        );
      for (const membership of target.memberships) {
        if (
          await tx.catalogLink.count({
            where: { responsibleMembershipId: membership.id },
          })
        ) {
          const replacement = input.replacementMembershipId
            ? await tx.membership.findFirst({
                where: {
                  id: input.replacementMembershipId,
                  organizationId: membership.organizationId,
                  status: "ACTIVE",
                  role: { in: editorRoles },
                  user: { status: "ACTIVE" },
                },
              })
            : null;
          ensure(
            replacement && replacement.userId !== userId,
            409,
            "REALLOCATION_REQUIRED",
            "Realocar os links oficiais é obrigatório antes da suspensão global.",
          );
          await tx.catalogLink.updateMany({
            where: { responsibleMembershipId: membership.id },
            data: {
              responsibleMembershipId: replacement.id,
              version: { increment: 1 },
            },
          });
        }
      }
    }
    await tx.user.update({
      where: { id: userId },
      data: {
        status: input.status,
        disabledAt: input.status === "DISABLED" ? new Date() : null,
        credentialsVersion: { increment: 1 },
      },
    });
    if (input.status === "ACTIVE")
      for (const member of target.memberships.filter(
        (member) => member.status === "ACTIVE",
      ))
        await ensureDashboard(tx, member.id);
    await tx.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await audit(
      tx,
      req,
      "security.account.status",
      "User",
      userId,
      input.reason,
      { status: input.status },
    );
  });
  res.json({ ok: true });
});
administration.post(
  "/organization/transfer-ownership",
  requireAuth,
  portal,
  roles("OWNER"),
  recent,
  async (req, res) => {
    const input = z.object({ version, targetMembershipId: id }).parse(req.body);
    await transaction(async (tx) => {
      const organization = await tx.organization.findUniqueOrThrow({
        where: { id: orgId(req) },
      });
      const actor = await tx.membership.findUniqueOrThrow({
        where: { id: memberId(req) },
      });
      ensure(
        actor.role === "OWNER" &&
          actor.status === "ACTIVE" &&
          organization.version === input.version,
        409,
        "VERSION_CONFLICT",
        "A propriedade mudou. Atualize a página.",
      );
      const target = await tx.membership.findFirst({
        where: {
          id: input.targetMembershipId,
          organizationId: organization.id,
          role: "ADMIN",
          status: "ACTIVE",
          user: { status: "ACTIVE" },
        },
      });
      ensure(
        target && target.id !== actor.id,
        400,
        "INVALID_SUCCESSOR",
        "Escolha um administrador ativo.",
      );
      await tx.membership.update({
        where: { id: actor.id },
        data: { role: "ADMIN", version: { increment: 1 } },
      });
      await tx.membership.update({
        where: { id: target.id },
        data: { role: "OWNER", version: { increment: 1 } },
      });
      await tx.organization.update({
        where: { id: organization.id },
        data: { version: { increment: 1 } },
      });
      await audit(
        tx,
        req,
        "organization.ownership.transferred",
        "Organization",
        organization.id,
        "",
        { previousMembershipId: actor.id, targetMembershipId: target.id },
      );
    });
    res.json({ ok: true });
  },
);
administration.patch(
  "/organization",
  requireAuth,
  portal,
  roles(...adminRoles),
  async (req, res) => {
    const input = z
      .object({
        version,
        name: z.string().trim().min(1).max(100).optional(),
        description: z.string().max(300).optional(),
        supportContact: z.string().trim().min(1).max(500).optional(),
        theme: themeSchema.optional(),
        allowedEmailDomains: z
          .array(
            z
              .string()
              .toLowerCase()
              .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/),
          )
          .max(100)
          .optional(),
        allowedInternalTargets: z
          .array(
            z.url().refine((value) => {
              const target = new URL(value);
              return (
                ["http:", "https:"].includes(target.protocol) &&
                target.origin === value &&
                !target.username &&
                !target.password
              );
            }, "Informe apenas a origem, sem caminho ou credenciais."),
          )
          .max(100)
          .optional(),
      })
      .parse(req.body);
    if (input.theme) validateTheme(input.theme);
    res.json(
      await transaction(async (tx) => {
        if (input.theme)
          for (const assetId of [
            input.theme.backgroundAssetId,
            input.theme.logoAssetId,
          ].filter(Boolean))
            ensure(
              await tx.asset.findFirst({
                where: {
                  id: assetId!,
                  organizationId: orgId(req),
                  ownerMembershipId: null,
                  ...(assetId === input.theme.logoAssetId &&
                  input.theme.logoPublic
                    ? { purpose: "CORPORATE_LOGO" }
                    : {}),
                },
              }),
              404,
              "NOT_FOUND",
              "Imagem corporativa não encontrada.",
            );
        const { version: expected, ...data } = input;
        const changed = await tx.organization.updateMany({
          where: { id: orgId(req), version: expected },
          data: { ...data, version: { increment: 1 } },
        });
        ensure(
          changed.count,
          409,
          "VERSION_CONFLICT",
          "A organização mudou. Atualize a página.",
        );
        await audit(
          tx,
          req,
          "organization.updated",
          "Organization",
          orgId(req),
        );
        return tx.organization.findUniqueOrThrow({ where: { id: orgId(req) } });
      }),
    );
  },
);
administration.get("/platform/cookie-policy", async (_req, res) => {
  const organization = await deploymentOrganization();
  ensure(organization, 404, "NOT_FOUND", "Organização não encontrada.");
  res.json({
    version: organization.version,
    policyVersion: organization.cookiePolicyVersion,
    content: organization.cookiePolicyContent,
  });
});
administration.post(
  "/platform/users/:id/revoke-sessions",
  recent,
  async (req, res) => {
    const input = z
      .object({ reason: z.string().trim().min(3).max(500) })
      .parse(req.body);
    const userId = id.parse(req.params.id);
    await transaction(async (tx) => {
      ensure(
        await tx.user.findUnique({ where: { id: userId } }),
        404,
        "NOT_FOUND",
        "Conta não encontrada.",
      );
      await tx.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await audit(
        tx,
        req,
        "security.sessions.revoked",
        "User",
        userId,
        input.reason,
      );
    });
    res.json({ ok: true });
  },
);
administration.put("/platform/cookie-policy", recent, async (req, res) => {
  const input = z
    .object({
      version,
      content: z.string().trim().min(10).max(10000),
      material: z.boolean(),
    })
    .parse(req.body);
  await transaction(async (tx) => {
    const selected = await deploymentOrganization();
    ensure(selected, 404, "NOT_FOUND", "Organização não encontrada.");
    const organization = await tx.organization.findUniqueOrThrow({
      where: { id: selected.id },
    });
    ensure(
      organization.version === input.version,
      409,
      "VERSION_CONFLICT",
      "A política mudou. Atualize a página.",
    );
    await tx.organization.update({
      where: { id: organization.id },
      data: {
        cookiePolicyContent: input.content,
        cookiePolicyVersion: { increment: input.material ? 1 : 0 },
        version: { increment: 1 },
      },
    });
    await audit(
      tx,
      req,
      "security.cookie-policy.published",
      "Organization",
      organization.id,
      "",
      { material: input.material },
    );
  });
  res.json({ ok: true });
});
for (const technical of [false, true])
  administration.get(
    technical ? "/platform/security-events" : "/admin/audit-events",
    async (req, res) => {
      const since = req.query.since
        ? z.coerce.date().parse(req.query.since)
        : undefined;
      const until = req.query.until
        ? z.coerce.date().parse(req.query.until)
        : undefined;

      const rows = await db.auditEvent.findMany({
        where: {
          organizationId: technical ? null : orgId(req),
          ...(technical ? { action: { startsWith: "security." } } : {}),
          ...(since || until ? { createdAt: { gte: since, lte: until } } : {}),
        },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      });
      res.json(
        adminPage(
          rows,
          req.query,
          (row) => `${row.action} ${row.entityType} ${row.reason}`,
        ),
      );
    },
  );
