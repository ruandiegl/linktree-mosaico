import type { Request } from "express";
import { db, type Tx } from "./config.js";
import { ensure, normalize, id } from "./rules.js";
import { homeSection } from "./home-state.js";

export const orgId = (req: Request) => req.auth!.membership!.organizationId;
export const memberId = (req: Request) => req.auth!.membershipId!;
export const editorRoles = ["EDITOR", "ADMIN", "OWNER"];
export const adminRoles = ["ADMIN", "OWNER"];
export async function ensureDashboard(tx: Tx, membershipId: string) {
  return tx.dashboard.upsert({
    where: { membershipId },
    update: {},
    create: {
      membershipId,
      sections: { create: { name: "Geral", position: 0, isDefault: true } },
    },
  });
}
export function adminPage<T extends { id: string }>(
  rows: T[],
  query: Request["query"],
  text: (row: T) => string = () => "",
) {
  const q = normalize(String(query.q || ""));
  const filtered = q
    ? rows.filter((row) => normalize(text(row)).includes(q))
    : rows;
  const cursor = String(query.cursor || "");
  const offset = cursor
    ? filtered.findIndex((row) => row.id === cursor) + 1
    : 0;
  ensure(!cursor || offset > 0, 400, "INVALID_CURSOR", "Atualize a lista.");
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 100));
  return {
    data: filtered.slice(offset, offset + limit),
    total: filtered.length,
    nextCursor:
      filtered.length > offset + limit ? filtered[offset + limit - 1].id : null,
  };
}
export async function validateIcon(
  tx: Tx,
  req: Request,
  value: string | undefined,
  personal: boolean,
) {
  if (!value) return;
  if (value.startsWith("asset:")) {
    const asset = await tx.asset.findFirst({
      where: {
        id: id.parse(value.slice(6)),
        organizationId: orgId(req),
        ...(personal
          ? {
              OR: [
                { ownerMembershipId: memberId(req) },
                { ownerMembershipId: null },
              ],
            }
          : { ownerMembershipId: null }),
        purpose: {
          in: personal
            ? ["PERSONAL_ICON", "CORPORATE_ICON"]
            : ["CORPORATE_ICON"],
        },
      },
    });
    ensure(asset, 404, "NOT_FOUND", "Ícone não encontrado neste contexto.");
  } else
    ensure(
      [
        "Link2",
        "Mail",
        "Kanban",
        "HardDrive",
        "MessagesSquare",
        "HeartHandshake",
        "BookOpen",
        "Github",
        "Figma",
        "Globe",
        "CalendarDays",
        "LifeBuoy",
        "GraduationCap",
        "Instagram",
        "Youtube",
        "Linkedin",
        ...[
          "instagram",
          "facebook",
          "figma",
          "github",
          "youtube",
          "whatsapp",
          "discord",
          "notion",
          "googledrive",
          "googlecalendar",
          "trello",
          "spotify",
          "tiktok",
          "x",
          "pinterest",
          "google",
          "apple",
        ].map((slug) => `brand:${slug}`),
      ].includes(value),
      400,
      "INVALID_ICON",
      "Escolha um ícone da biblioteca.",
    );
}
export async function getDashboard(req: Request, tx: Tx = db) {
  const dashboard = await tx.dashboard.findUnique({
    where: { membershipId: memberId(req) },
    include: { sections: { orderBy: [{ position: "asc" }, { id: "asc" }] } },
  });
  ensure(dashboard, 404, "NOT_FOUND", "Painel não encontrado.");
  return dashboard;
}
export async function bumpDashboard(
  tx: Tx,
  dashboardId: string,
  expected?: number,
) {
  const changed = await tx.dashboard.updateMany({
    where: {
      id: dashboardId,
      ...(expected === undefined ? {} : { version: expected }),
    },
    data: { version: { increment: 1 } },
  });
  ensure(
    changed.count === 1,
    409,
    "VERSION_CONFLICT",
    "Seu painel mudou em outra sessão. Atualize antes de continuar.",
  );
}
export async function addItem(
  tx: Tx,
  req: Request,
  input: {
    catalogLinkId?: string;
    personalLinkId?: string;
    dashboardSectionId?: string;
    favorite?: boolean;
  },
) {
  if (input.dashboardSectionId)
    input = {
      ...input,
      dashboardSectionId: await homeSection(tx, req, input.dashboardSectionId),
    };
  ensure(
    !!input.catalogLinkId !== !!input.personalLinkId,
    400,
    "INVALID_REFERENCE",
    "Escolha um único link.",
  );
  const dashboard = await getDashboard(req, tx);
  const section =
    dashboard.sections.find((s) => s.id === input.dashboardSectionId) ||
    (!input.dashboardSectionId
      ? dashboard.sections.find((s) => s.isDefault)
      : undefined);
  ensure(section, 404, "NOT_FOUND", "Grupo não encontrado.");
  if (input.catalogLinkId)
    ensure(
      await tx.catalogLink.findFirst({
        where: {
          id: input.catalogLinkId,
          organizationId: orgId(req),
          archivedAt: null,
        },
      }),
      404,
      "NOT_FOUND",
      "Link não encontrado.",
    );
  if (input.personalLinkId)
    ensure(
      await tx.personalLink.findFirst({
        where: {
          id: input.personalLinkId,
          ownerMembershipId: memberId(req),
          archivedAt: null,
        },
      }),
      404,
      "NOT_FOUND",
      "Link não encontrado.",
    );
  const reference = input.catalogLinkId
    ? { catalogLinkId: input.catalogLinkId }
    : { personalLinkId: input.personalLinkId };
  const existing = await tx.dashboardItem.findFirst({
    where: { dashboardId: dashboard.id, ...reference },
  });
  if (existing) {
    if (input.favorite && !existing.favorite) {
      await bumpDashboard(tx, dashboard.id);
      return tx.dashboardItem.update({
        where: { id: existing.id },
        data: { favorite: true },
      });
    }
    return existing;
  }
  ensure(
    (await tx.dashboardItem.count({ where: { dashboardId: dashboard.id } })) <
      500,
    400,
    "LIMIT_REACHED",
    "Seu painel comporta 500 inclusões, contando as arquivadas.",
  );
  const max = await tx.dashboardItem.aggregate({
    where: { dashboardSectionId: section.id },
    _max: { position: true },
  });
  await bumpDashboard(tx, dashboard.id);
  return tx.dashboardItem.create({
    data: {
      dashboardId: dashboard.id,
      dashboardSectionId: section.id,
      ...reference,
      favorite: input.favorite || false,
      position: (max._max.position ?? -1) + 1,
    },
  });
}
export function page<
  T extends {
    id: string;
    title?: string;
    description?: string;
    url?: string;
    tags?: { tag: { id: string; name: string } }[];
  },
>(rows: T[], query: Request["query"]) {
  const q = normalize(String(query.q || ""));
  const tagIds = String(query.tagIds || "")
    .split(",")
    .filter(Boolean);
  let filtered = rows.filter(
    (row) =>
      (!q ||
        normalize(
          [
            row.title,
            row.description,
            row.url ? new URL(row.url).host : "",
            ...(row.tags?.map((t) => t.tag.name) || []),
          ].join(" "),
        ).includes(q)) &&
      tagIds.every((tag) => row.tags?.some((t) => t.tag.id === tag)),
  );
  const total = filtered.length;
  if (query.cursor) {
    const index = filtered.findIndex((r) => r.id === String(query.cursor));
    ensure(index !== -1, 400, "INVALID_CURSOR", "Atualize a lista.");
    filtered = filtered.slice(index + 1);
  }
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 100));
  return {
    data: filtered.slice(0, limit),
    total,
    nextCursor: filtered.length > limit ? filtered[limit - 1].id : null,
  };
}
