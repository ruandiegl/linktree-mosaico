import {
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { importPKCS8, importSPKI, jwtVerify, SignJWT } from "jose";
import type { Request, Response, NextFunction } from "express";
import type { Prisma, User, Session } from "@prisma/client";
import { config, db, type Tx, transaction } from "./config.js";
import { AppError, ensure } from "./rules.js";

const privateKey = await importPKCS8(config.privateKey, "RS256");
const publicKey = await importSPKI(config.publicKey, "RS256");
const issuer = "mosaico-links";
export const hash = (text: string) =>
  createHash("sha256").update(text).digest("hex");
export const random = () => randomBytes(32).toString("base64url");
export const cookie = {
  httpOnly: true,
  secure: true,
  sameSite: "lax" as const,
  path: "/",
};
type ActiveSession = Prisma.SessionGetPayload<{
  include: { user: true; membership: { include: { organization: true } } };
}>;
declare module "express-serve-static-core" {
  interface Request {
    auth?: ActiveSession;
    requestId: string;
  }
}
export function profile(session: ActiveSession) {
  return {
    id: session.user.id,
    displayName: session.user.displayName,
    version: session.user.version,
    email: session.user.emailNormalized,
    platformRole: session.user.platformRole,
    role: session.membership?.role,
    context: session.context,
    membershipId: session.membershipId,
    organization: session.membership?.organization,
  };
}
async function sign(session: Session, type: "access" | "refresh", jti: string) {
  const end =
    type === "access"
      ? Math.min(
          Date.now() + 15 * 60000,
          session.expiresAt.getTime(),
          session.absoluteExpiresAt.getTime(),
        )
      : Math.min(
          session.expiresAt.getTime(),
          session.absoluteExpiresAt.getTime(),
        );
  return new SignJWT({
    sid: session.id,
    context: session.context,
    type,
    cv: session.credentialsVersion,
  })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setSubject(session.userId)
    .setIssuer(issuer)
    .setAudience(session.context)
    .setIssuedAt()
    .setNotBefore("0s")
    .setExpirationTime(Math.floor(end / 1000))
    .setJti(jti)
    .sign(privateKey);
}
export async function verify(token: string, type: "access" | "refresh") {
  const { payload } = await jwtVerify(token, publicKey, {
    algorithms: ["RS256"],
    issuer,
    audience: ["PORTAL", "PLATFORM"],
    requiredClaims: [
      "exp",
      "nbf",
      "sub",
      "sid",
      "jti",
      "type",
      "cv",
      "context",
    ],
  });
  ensure(
    payload.type === type && payload.context === payload.aud,
    401,
    "INVALID_TOKEN",
    "Sessão inválida. Entre novamente.",
  );
  return payload;
}
export async function attachAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  const token = req.cookies["__Host-access"];
  if (token) {
    try {
      const payload = await verify(token, "access");
      const session = await db.session.findUnique({
        where: { id: String(payload.sid) },
        include: {
          user: true,
          membership: { include: { organization: true } },
        },
      });
      if (
        session &&
        !session.revokedAt &&
        session.user.status === "ACTIVE" &&
        session.userId === payload.sub &&
        session.context === payload.context &&
        session.credentialsVersion === payload.cv &&
        session.user.credentialsVersion === payload.cv &&
        session.expiresAt > new Date() &&
        session.absoluteExpiresAt > new Date() &&
        (session.context === "PLATFORM"
          ? session.user.platformRole === "DEVELOPER_ADMIN"
          : session.membership?.status === "ACTIVE")
      )
        req.auth = session;
    } catch {
      /* Invalid cookies grant no authority. */
    }
  }
  next();
}
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  ensure(
    req.auth,
    401,
    "UNAUTHENTICATED",
    "Sua sessão expirou. Entre novamente.",
  );
  next();
}
export function portal(req: Request, _res: Response, next: NextFunction) {
  ensure(
    req.auth?.context === "PORTAL" && req.auth.membership,
    403,
    "FORBIDDEN",
    "Entre no portal com uma associação ativa.",
  );
  next();
}
export const roles =
  (...allowed: string[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    ensure(
      req.auth?.membership && allowed.includes(req.auth.membership.role),
      403,
      "FORBIDDEN",
      "Você não tem permissão para esta ação.",
    );
    next();
  };
export function technical(req: Request, _res: Response, next: NextFunction) {
  ensure(
    req.auth?.context === "PLATFORM" &&
      req.auth.user.platformRole === "DEVELOPER_ADMIN",
    403,
    "FORBIDDEN",
    "Acesso exclusivo da equipe técnica.",
  );
  next();
}
export function recent(req: Request, _res: Response, next: NextFunction) {
  ensure(
    req.auth?.reauthenticatedAt &&
      req.auth.reauthenticatedAt.getTime() > Date.now() - 5 * 60000,
    403,
    "REAUTH_REQUIRED",
    "Confirme sua senha para continuar.",
  );
  next();
}
export function clearCookies(res: Response) {
  for (const name of ["__Host-access", "__Host-refresh", "__Host-csrf"])
    res.clearCookie(name, cookie);
}
export async function setTokens(
  res: Response,
  session: Session,
  refreshJti: string,
) {
  const ttl = Math.max(
    0,
    Math.min(session.expiresAt.getTime(), session.absoluteExpiresAt.getTime()) -
      Date.now(),
  );
  res.cookie("__Host-access", await sign(session, "access", randomUUID()), {
    ...cookie,
    maxAge: Math.min(15 * 60000, ttl),
  });
  res.cookie("__Host-refresh", await sign(session, "refresh", refreshJti), {
    ...cookie,
    maxAge: ttl,
  });
}
export async function createSession(
  res: Response,
  user: User,
  context: string,
  membershipId?: string,
) {
  const jti = random();
  const session = await db.session.create({
    data: {
      userId: user.id,
      membershipId,
      context,
      refreshTokenHash: hash(jti),
      credentialsVersion: user.credentialsVersion,
      expiresAt: new Date(Date.now() + 12 * 3600000),
      absoluteExpiresAt: new Date(Date.now() + 7 * 86400000),
    },
  });
  await setTokens(res, session, jti);
  return session;
}
function csrfSignature(context: string, nonce: string) {
  return createHmac("sha256", config.cookieKey)
    .update(`${context}:${nonce}`)
    .digest("base64url");
}
export function csrfToken(req: Request, res: Response) {
  const nonce = random();
  const value = `${nonce}.${csrfSignature(req.auth?.id || "anonymous", nonce)}`;
  res.cookie("__Host-csrf", value, {
    ...cookie,
    sameSite: "strict",
    maxAge: 3600000,
  });
  res.json({ token: value });
}
export function csrf(req: Request, _res: Response, next: NextFunction) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  ensure(
    req.get("origin") === config.origin,
    403,
    "INVALID_ORIGIN",
    "Origem não autorizada.",
  );
  const value = req.get("x-csrf-token") || "";
  const stored = String(req.cookies["__Host-csrf"] || "");
  const [nonce, signature] = value.split(".");
  const expected = csrfSignature(req.auth?.id || "anonymous", nonce || "");
  ensure(
    value === stored &&
      signature &&
      signature.length === expected.length &&
      timingSafeEqual(Buffer.from(signature), Buffer.from(expected)),
    403,
    "CSRF",
    "Atualize a página e tente novamente.",
  );
  next();
}
export async function audit(
  tx: Tx,
  req: Request,
  action: string,
  entityType: string,
  entityId: string,
  reason = "",
  safeChanges: Prisma.InputJsonValue = {},
) {
  return tx.auditEvent.create({
    data: {
      organizationId: req.auth?.membership?.organizationId,
      actorUserId: req.auth!.userId,
      action,
      entityType,
      entityId,
      reason,
      safeChanges,
      requestId: req.requestId,
    },
  });
}
export async function refresh(req: Request, res: Response) {
  let payload;
  try {
    payload = await verify(req.cookies["__Host-refresh"] || "", "refresh");
  } catch {
    throw new AppError(
      401,
      "UNAUTHENTICATED",
      "Entre novamente para continuar.",
    );
  }
  const jti = random();
  const result = await transaction(async (tx) => {
    const session = await tx.session.findUnique({
      where: { id: String(payload.sid) },
      include: { user: true, membership: true },
    });
    ensure(
      session &&
        !session.revokedAt &&
        session.user.status === "ACTIVE" &&
        session.userId === payload.sub &&
        session.context === payload.context &&
        session.credentialsVersion === payload.cv &&
        session.user.credentialsVersion === payload.cv &&
        session.expiresAt > new Date() &&
        session.absoluteExpiresAt > new Date() &&
        (session.context === "PLATFORM"
          ? session.user.platformRole === "DEVELOPER_ADMIN"
          : session.membership?.status === "ACTIVE"),
      401,
      "UNAUTHENTICATED",
      "Sua sessão foi encerrada.",
    );
    const recentTokens = (
      Array.isArray(session.recentRefreshTokens)
        ? session.recentRefreshTokens
        : []
    )
      .filter(
        (value): value is { hash: string; at: number } =>
          !!value &&
          typeof value === "object" &&
          !Array.isArray(value) &&
          typeof value.hash === "string" &&
          typeof value.at === "number",
      )
      .filter((value) => value.at > Date.now() - 5000);
    if (session.refreshTokenHash !== hash(String(payload.jti))) {
      if (
        recentTokens.some(
          (value) => value.hash === hash(String(payload.jti)),
        ) ||
        (session.previousRefreshTokenHash === hash(String(payload.jti)) &&
          session.rotatedAt &&
          session.rotatedAt.getTime() > Date.now() - 5000)
      )
        return { conflict: true as const };
      await tx.session.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });
      return { invalid: true as const };
    }
    return {
      session: await tx.session.update({
        where: { id: session.id },
        data: {
          previousRefreshTokenHash: session.refreshTokenHash,
          recentRefreshTokens: [
            ...recentTokens,
            { hash: session.refreshTokenHash, at: Date.now() },
          ],
          refreshTokenHash: hash(jti),
          rotatedAt: new Date(),
          lastSeenAt: new Date(),
          expiresAt: new Date(
            Math.min(
              Date.now() + 12 * 3600000,
              session.absoluteExpiresAt.getTime(),
            ),
          ),
        },
      }),
    };
  });
  if ("conflict" in result)
    throw new AppError(
      409,
      "REFRESH_RACE",
      "Outra aba renovou a sessão. Tente novamente.",
    );
  if (!("session" in result) || !result.session) {
    clearCookies(res);
    throw new AppError(401, "TOKEN_REUSED", "Sessão encerrada por segurança.");
  }
  await setTokens(res, result.session, jti);
  res.json({ ok: true });
}
