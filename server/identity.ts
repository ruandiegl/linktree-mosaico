import { Router } from "express";
import argon2 from "argon2";
import { z } from "zod";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { deploymentOrganization, config, db, transaction } from "./config.js";
import { ensure, id, name, version } from "./rules.js";
import { selfPasswordSchema } from "./account-inputs.js";
import {
  cookie,
  csrfToken,
  createSession,
  requireAuth,
  profile,
  hash,
  refresh,
  clearCookies,
  verify,
  portal,
  audit,
} from "./auth.js";

export const identity = Router();
identity.get("/auth/csrf", csrfToken);
const loginSchema = z.object({
  email: z.email().transform((x) => x.toLowerCase().trim()),
  password: z.string().min(1).max(128),
  context: z.enum(["PORTAL", "PLATFORM"]).default("PORTAL"),
});
identity.post("/auth/login", async (req, res) => {
  const input = loginSchema.parse(req.body);
  const user = await db.user.findUnique({
    where: { emailNormalized: input.email },
  });
  // Missing accounts still incur password work without exposing account existence.
  const valid = user
    ? await argon2.verify(user.passwordHash, input.password)
    : await argon2.hash(input.password).then(() => false);
  ensure(
    user && valid && user.status === "ACTIVE",
    401,
    "INVALID_CREDENTIALS",
    "Email ou senha incorretos, ou acesso indisponível.",
  );
  const member =
    input.context === "PORTAL"
      ? await db.membership.findFirst({
          where: { userId: user.id, status: "ACTIVE" },
        })
      : null;
  ensure(
    input.context === "PLATFORM"
      ? user.platformRole === "DEVELOPER_ADMIN"
      : member,
    403,
    "FORBIDDEN",
    "Este acesso não está disponível para sua conta.",
  );
  await createSession(res, user, input.context, member?.id);
  res.json({ ok: true });
});
identity.post("/auth/refresh", refresh);
identity.post("/auth/logout", async (req, res) => {
  let sessionId = req.auth?.id;
  if (!sessionId) {
    try {
      sessionId = String(
        (await verify(req.cookies["__Host-refresh"] || "", "refresh")).sid,
      );
    } catch {
      /* Logout remains idempotent. */
    }
  }
  if (sessionId)
    await db.session.updateMany({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });
  clearCookies(res);
  res.json({ ok: true });
});
identity.get("/auth/me", requireAuth, (req, res) =>
  res.json(profile(req.auth!)),
);
identity.patch("/me/profile", requireAuth, portal, async (req, res) => {
  const input = z.object({ version, name }).parse(req.body);
  const user = await transaction(async (tx) => {
    const changed = await tx.user.updateMany({
      where: { id: req.auth!.userId, version: input.version },
      data: { displayName: input.name, version: { increment: 1 } },
    });
    ensure(
      changed.count,
      409,
      "VERSION_CONFLICT",
      "Seu perfil mudou. Carregue a versão atual antes de salvar.",
    );
    return tx.user.findUniqueOrThrow({
      where: { id: req.auth!.userId },
      select: { id: true, displayName: true, version: true },
    });
  });
  res.json(user);
});
identity.post("/me/password", requireAuth, portal, async (req, res) => {
  const input = selfPasswordSchema.parse(req.body);
  const session = req.auth!;
  ensure(
    await argon2.verify(session.user.passwordHash, input.currentPassword),
    403,
    "INVALID_CURRENT_PASSWORD",
    "Senha atual incorreta.",
  );
  const passwordHash = await argon2.hash(input.password);
  await transaction(async (tx) => {
    const active = await tx.session.findFirst({
      where: {
        id: session.id,
        revokedAt: null,
        credentialsVersion: session.user.credentialsVersion,
        expiresAt: { gt: new Date() },
        absoluteExpiresAt: { gt: new Date() },
      },
    });
    ensure(
      active,
      409,
      "CREDENTIALS_CHANGED",
      "Seu acesso mudou. Entre novamente antes de trocar a senha.",
    );
    const changed = await tx.user.updateMany({
      where: {
        id: session.userId,
        status: "ACTIVE",
        credentialsVersion: session.user.credentialsVersion,
        passwordHash: session.user.passwordHash,
      },
      data: {
        passwordHash,
        credentialsVersion: { increment: 1 },
        version: { increment: 1 },
      },
    });
    ensure(
      changed.count,
      409,
      "CREDENTIALS_CHANGED",
      "Sua senha mudou. Entre novamente antes de tentar outra vez.",
    );
    await tx.session.updateMany({
      where: { userId: session.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await audit(tx, req, "account.password.changed", "User", session.userId);
  });
  clearCookies(res);
  res.json({ ok: true });
});
identity.post("/auth/reauthenticate", requireAuth, async (req, res) => {
  const { password } = z
    .object({ password: z.string().min(1).max(128) })
    .parse(req.body);
  ensure(
    await argon2.verify(req.auth!.user.passwordHash, password),
    403,
    "INVALID_CREDENTIALS",
    "Senha incorreta.",
  );
  await db.session.update({
    where: { id: req.auth!.id },
    data: { reauthenticatedAt: new Date() },
  });
  res.json({ ok: true });
});
identity.get("/me/sessions", requireAuth, async (req, res) =>
  res.json(
    await db.session.findMany({
      where: {
        userId: req.auth!.userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: {
        id: true,
        createdAt: true,
        lastSeenAt: true,
        context: true,
        absoluteExpiresAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
  ),
);
identity.delete("/me/sessions/:id", requireAuth, async (req, res) => {
  await db.session.updateMany({
    where: { id: id.parse(req.params.id), userId: req.auth!.userId },
    data: { revokedAt: new Date() },
  });
  res.json({ ok: true });
});
identity.post("/me/sessions/revoke-others", requireAuth, async (req, res) => {
  await db.session.updateMany({
    where: { userId: req.auth!.userId, id: { not: req.auth!.id } },
    data: { revokedAt: new Date() },
  });
  res.json({ ok: true });
});
identity.get("/public/access-help", async (_req, res) => {
  const org = await deploymentOrganization();
  res.json({
    contact:
      org?.supportContact || "Entre em contato com a equipe de tecnologia.",
  });
});
identity.get("/invites/inspect", async (req, res) => {
  const invite = await db.invite.findUnique({
    where: { tokenHash: hash(req.get("x-invite-token") || "") },
    include: { organization: true },
  });
  ensure(
    invite && invite.status === "PENDING" && invite.expiresAt > new Date(),
    400,
    "INVALID_INVITE",
    "Convite expirado, revogado ou já utilizado.",
  );
  const user = await db.user.findUnique({
    where: { emailNormalized: invite.emailNormalized },
    select: { id: true },
  });
  res.json({
    organization: invite.organization.name,
    email: invite.emailNormalized.replace(/^(.).+(@.+)$/, "$1***$2"),
    expiresAt: invite.expiresAt,
    provisioned: !!user,
  });
});
identity.post("/invites/accept", async (req, res) => {
  const input = z
    .object({
      token: z.string().min(20),
      name,
      password: z.string().max(128).optional(),
    })
    .parse(req.body);
  const invite = await db.invite.findUnique({
    where: { tokenHash: hash(input.token) },
  });
  ensure(
    invite && invite.status === "PENDING" && invite.expiresAt > new Date(),
    400,
    "INVALID_INVITE",
    "Este convite não está mais disponível.",
  );
  const user = await db.user.findUnique({
    where: { emailNormalized: invite.emailNormalized },
  });
  ensure(
    user && user.status !== "DISABLED",
    409,
    "NOT_PROVISIONED",
    "Seu acesso está em preparação. Fale com a equipe técnica.",
  );
  ensure(
    req.auth?.userId === user.id ||
      (input.password &&
        (await argon2.verify(user.passwordHash, input.password))),
    401,
    "INVALID_CREDENTIALS",
    "A senha provisionada não confere.",
  );
  const membership = await transaction(async (tx) => {
    const currentUser = await tx.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    ensure(
      currentUser.status !== "DISABLED" &&
        currentUser.credentialsVersion === user.credentialsVersion,
      409,
      "CREDENTIALS_CHANGED",
      "O acesso mudou. Solicite um novo convite ou entre novamente.",
    );
    const result = await tx.invite.updateMany({
      where: {
        id: invite.id,
        tokenHash: hash(input.token),
        version: invite.version,
        status: "PENDING",
        expiresAt: { gt: new Date() },
      },
      data: { status: "ACCEPTED", version: { increment: 1 } },
    });
    ensure(
      result.count === 1,
      409,
      "INVITE_USED",
      "O convite já foi utilizado.",
    );
    const existing = await tx.membership.findUnique({
      where: {
        organizationId_userId: {
          organizationId: invite.organizationId,
          userId: user.id,
        },
      },
    });
    ensure(
      !existing,
      409,
      "ALREADY_MEMBER",
      "Esta conta já possui uma associação.",
    );
    const member = await tx.membership.create({
      data: {
        organizationId: invite.organizationId,
        userId: user.id,
        role: invite.role,
        dashboard: {
          create: {
            sections: {
              create: { name: "Geral", position: 0, isDefault: true },
            },
          },
        },
      },
      include: { dashboard: { include: { sections: true } } },
    });
    const seeds = await tx.catalogLink.findMany({
      where: {
        organizationId: invite.organizationId,
        archivedAt: null,
        seedOnboarding: true,
      },
      orderBy: [{ position: "asc" }, { id: "asc" }],
      take: 500,
    });
    if (seeds.length)
      await tx.dashboardItem.createMany({
        data: seeds.map((link, index) => ({
          dashboardId: member.dashboard!.id,
          dashboardSectionId: member.dashboard!.sections[0].id,
          catalogLinkId: link.id,
          position: index,
        })),
      });
    await tx.user.update({
      where: { id: user.id },
      data: {
        status: "ACTIVE",
        displayName: input.name,
        emailVerifiedAt: new Date(),
      },
    });
    return member;
  });
  await createSession(
    res,
    { ...user, status: "ACTIVE" },
    "PORTAL",
    membership.id,
  );
  res.json({ ok: true });
});
function receiptSignature(value: string) {
  return createHmac("sha256", config.cookieKey)
    .update(value)
    .digest("base64url");
}
function receipt(req: import("express").Request) {
  const [value, signature] = String(
    req.cookies["__Host-cookie-preferences"] || "",
  ).split(".");
  const expected = receiptSignature(value || "");
  return value &&
    signature &&
    expected.length === signature.length &&
    timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
    ? value
    : null;
}
identity.get("/public/cookie-policy", async (_req, res) => {
  const org = await deploymentOrganization();
  res.json({
    version: org?.cookiePolicyVersion || 1,
    content: org?.cookiePolicyContent || "",
    optionalCategories: [
      {
        id: "analytics",
        name: "Estatísticas de uso",
        provider: "PostHog",
        description:
          "Com sua autorização, medimos visitas, links públicos acessados, redes sociais e controles. Coordenadas de cliques na página pública formam um mapa visual. Você pode desativar essa opção a qualquer momento.",
      },
    ],
    cookies: [
      {
        name: "__Host-access",
        duration: "15 minutos",
        purpose: "Autenticação",
      },
      {
        name: "__Host-refresh",
        duration: "12 horas de inatividade; máximo de 7 dias",
        purpose: "Continuidade da sessão",
      },
      {
        name: "__Host-csrf",
        duration: "1 hora",
        purpose: "Proteção de operações",
      },
      {
        name: "__Host-cookie-preferences",
        duration: "180 dias",
        purpose: "Lembrar sua escolha",
      },
      {
        name: "ph_* (PostHog)",
        duration: "Até 180 dias",
        purpose:
          "Estatísticas opcionais de navegação e uso, somente após sua autorização",
      },
    ],
  });
});
identity.get("/cookie-preferences", async (req, res) => {
  const receiptId = receipt(req);
  const policy = await deploymentOrganization();
  const choice = receiptId
    ? await db.cookieConsent.findFirst({
        where: { receiptId },
        orderBy: { decidedAt: "desc" },
      })
    : null;
  const recorded =
    !!choice && choice.policyVersion === (policy?.cookiePolicyVersion || 1);
  const categories = choice?.categories;
  const analytics =
    recorded &&
    choice?.action === "ACCEPTED" &&
    categories !== null &&
    typeof categories === "object" &&
    !Array.isArray(categories) &&
    categories.analytics === true;
  res.json({
    necessary: true,
    optional: analytics,
    analytics,
    recorded,
    policyVersion: policy?.cookiePolicyVersion || 1,
    decidedAt: choice?.decidedAt,
  });
});
identity.post("/cookie-preferences", async (req, res) => {
  const input = z
    .object({
      policyVersion: z.number().int(),
      action: z.enum(["ACKNOWLEDGED", "ACCEPTED", "REJECTED", "WITHDRAWN"]),
      analytics: z.boolean().default(false),
    })
    .refine((input) => !input.analytics || input.action === "ACCEPTED", {
      path: ["analytics"],
      message: "Para permitir estatísticas, confirme essa escolha.",
    })
    .parse(req.body);
  const policy = await deploymentOrganization();
  ensure(
    input.policyVersion === (policy?.cookiePolicyVersion || 1),
    409,
    "POLICY_CHANGED",
    "A política mudou. Leia a versão atual.",
  );
  const receiptId = receipt(req) || randomUUID();
  await transaction(async (tx) => {
    const previous = await tx.cookieConsent.findFirst({
      where: { receiptId },
      orderBy: { decidedAt: "desc" },
    });
    const analytics = input.action === "ACCEPTED" && input.analytics;
    await tx.cookieConsent.create({
      data: {
        receiptId,
        policyVersion: input.policyVersion,
        action: input.action,
        categories: { necessary: true, optional: analytics, analytics },
        supersedesId: previous?.id,
        decidedAt: new Date(
          Math.max(Date.now(), (previous?.decidedAt.getTime() || 0) + 1),
        ),
      },
    });
  });
  res.cookie(
    "__Host-cookie-preferences",
    `${receiptId}.${receiptSignature(receiptId)}`,
    { ...cookie, maxAge: 180 * 86400000 },
  );
  res.json({ ok: true });
});
identity.get("/organization", requireAuth, portal, (req, res) =>
  res.json(req.auth!.membership!.organization),
);
