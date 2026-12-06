import express from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { randomUUID, createHash } from "node:crypto";
import { MulterError } from "multer";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { db } from "./config.js";
import { AppError } from "./rules.js";
import { attachAuth, csrf } from "./auth.js";
import { identity } from "./identity.js";
import { catalog } from "./catalog.js";
import { dashboard } from "./dashboard.js";
import { administration } from "./administration.js";
import { files } from "./files.js";
import { home } from "./home.js";
import { unifiedHome } from "./unified-home.js";

export const app = express();
app.disable("x-powered-by");
if (process.env.TRUST_PROXY_HOPS)
  app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS));
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", "blob:", "data:"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'", "https://us-assets.i.posthog.com"],
        connectSrc: [
          "'self'",
          "https://us.i.posthog.com",
          "https://us-assets.i.posthog.com",
        ],
      },
    },
  }),
);
app.use((req, res, next) => {
  req.requestId = randomUUID();
  res.setHeader("X-Request-ID", req.requestId);
  res.setHeader("Cache-Control", "no-store");
  const began = performance.now();
  if (process.env.NODE_ENV !== "test")
    res.once("finish", () =>
      console.log(
        JSON.stringify({
          event: "http.completed",
          requestId: req.requestId,
          method: req.method,
          route:
            typeof req.route?.path === "string" ? req.route.path : "unmatched",
          status: res.statusCode,
          durationMs: Math.round(performance.now() - began),
        }),
      ),
    );
  next();
});
app.use("/api/v1/me/home/order", express.json({ limit: "192kb" }));
app.use(express.json({ limit: "96kb" }), cookieParser());
app.get("/api/v1/health/live", (_req, res) => res.json({ status: "ok" }));
app.get("/api/v1/health/ready", async (_req, res) => {
  await db.$queryRaw`SELECT 1`;
  res.json({ status: "ready" });
});
const api = express.Router();
api.use(attachAuth);
const authLimit = rateLimit({
  windowMs: 15 * 60000,
  limit: process.env.NODE_ENV === "test" ? 1000 : 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    error: {
      code: "RATE_LIMIT",
      message: "Muitas tentativas. Aguarde alguns minutos.",
    },
  },
});
api.use(
  [
    "/auth/login",
    "/auth/refresh",
    "/auth/reauthenticate",
    "/me/password",
    "/platform",
    "/admin/invites",
    "/admin/members",
    "/invites",
    "/cookie-preferences",
  ],
  authLimit,
);
api.use(csrf);
api.use(
  ["/auth/login", "/auth/reauthenticate", "/me/password"],
  rateLimit({
    windowMs: 15 * 60000,
    limit: process.env.NODE_ENV === "test" ? 1000 : 10,
    skipSuccessfulRequests: true,
    keyGenerator: (req) =>
      createHash("sha256")
        .update(
          req.auth?.userId ||
            String(req.body?.email || "anonymous")
              .trim()
              .toLowerCase(),
        )
        .digest("hex"),
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      error: {
        code: "RATE_LIMIT",
        message: "Muitas tentativas para esta conta. Aguarde alguns minutos.",
      },
    },
  }),
);
api.use(home, unifiedHome, identity, catalog, dashboard, administration, files);
app.use("/api/v1", api);
app.use("/api", (_req, res) =>
  res
    .status(404)
    .json({ error: { code: "NOT_FOUND", message: "Recurso não encontrado." } }),
);
app.use(
  (
    error: unknown,
    req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    if (error instanceof ZodError)
      return res.status(400).json({
        error: {
          code: "VALIDATION",
          message: "Confira os campos informados.",
          fieldErrors: error.flatten().fieldErrors,
          requestId: req.requestId,
        },
      });
    if (error instanceof AppError)
      return res.status(error.status).json({
        error: {
          code: error.code,
          message: error.message,
          details: error.details,
          requestId: req.requestId,
        },
      });
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      ["P2002", "P2003", "P2025", "P2034"].includes(error.code)
    )
      return res.status(409).json({
        error: {
          code: "CONFLICT",
          message: "Os dados mudaram ou possuem vínculos. Atualize a página.",
          requestId: req.requestId,
        },
      });
    if (
      typeof error === "object" &&
      error &&
      "code" in error &&
      error.code === "LIMIT_FILE_SIZE"
    )
      return res.status(413).json({
        error: {
          code: "FILE_TOO_LARGE",
          message: "O arquivo ultrapassa o limite permitido.",
        },
      });
    if (error instanceof MulterError)
      return res.status(400).json({
        error: {
          code: "INVALID_UPLOAD",
          message: "Envie uma imagem por vez.",
        },
      });
    if (
      typeof error === "object" &&
      error &&
      "type" in error &&
      error.type === "entity.too.large"
    )
      return res.status(413).json({
        error: {
          code: "PAYLOAD_TOO_LARGE",
          message: "Os dados ultrapassam o tamanho permitido.",
        },
      });
    if (error instanceof SyntaxError)
      return res
        .status(400)
        .json({ error: { code: "INVALID_JSON", message: "Dados inválidos." } });
    console.error(
      JSON.stringify({
        requestId: req.requestId,
        type: error instanceof Error ? error.constructor.name : "UnknownError",
      }),
    );
    return res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Não foi possível concluir. Tente novamente.",
        requestId: req.requestId,
      },
    });
  },
);
