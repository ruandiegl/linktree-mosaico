import { Router } from "express";
import { db, deploymentOrganization, transaction } from "./config.js";
import { requireAuth, portal, roles, audit } from "./auth.js";
import { orgId, editorRoles } from "./domain.js";
import { ensure, id, AppError, homePatchSchema } from "./rules.js";
import { defaultSocialLinks } from "./home-defaults.js";
import { storage } from "./storage.js";
import { styleSchema, themeSchema } from "./rules.js";
export const home = Router();
const publicWhere = {
  archivedAt: null,
  showOnHomepage: true,
  visibility: "PUBLIC",
  section: { archivedAt: null },
} as const;
async function response(organizationId?: string, authenticated = false) {
  const organization = organizationId
    ? await db.organization.findUnique({ where: { id: organizationId } })
    : await deploymentOrganization();
  const theme = themeSchema.parse(organization?.theme || {});
  const logo =
    theme.logoAssetId && (authenticated || theme.logoPublic)
      ? `/api/v1/${authenticated ? "" : "public/"}assets/${theme.logoAssetId}`
      : undefined;
  const links = organization
    ? await db.catalogLink.findMany({
        where: {
          organizationId: organization.id,
          ...publicWhere,
          ...(authenticated ? { visibility: undefined } : {}),
        },
        select: {
          id: true,
          title: true,
          description: true,
          url: true,
          icon: true,
          featured: true,
          style: true,
          createdAt: true,
          section: { select: { id: true, name: true, position: true } },
        },
        orderBy: [{ position: "asc" }, { id: "asc" }],
      })
    : [];
  return {
    brand: {
      name: organization?.name || "Mosaico & Co.",
      description:
        organization?.description ?? "Gerar vendas é o nosso trabalho.",
      logoUrl: logo || "/brand/mosaico-logo.svg",
      logoLightUrl: logo || "/brand/mosaico-logo.svg",
      socialLinks: theme.publicHome?.socialLinks ?? defaultSocialLinks,
    },
    links: links.map(({ section: _section, style, ...link }) => ({
      ...link,
      style: styleSchema.omit({ icon: true }).parse(style),
    })),
    categories: [
      ...new Map(links.map((link) => [link.section.id, link.section])).values(),
    ]
      .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
      .map((section) => ({
        id: section.id,
        name: section.name,
        position: section.position,
        itemIds: links
          .filter((link) => link.section.id === section.id)
          .map((link) => link.id),
      })),
  };
}
home.get("/public/home", async (_req, res) => res.json(await response()));
home.use("/admin/home", requireAuth, portal, roles(...editorRoles));
async function homeOrganization(organizationId: string) {
  const deployed = await deploymentOrganization();
  ensure(
    deployed?.id === organizationId,
    403,
    "NOT_DEPLOYMENT_ORGANIZATION",
    "Esta conta não administra a página pública desta instalação.",
  );
  return db.organization.findUniqueOrThrow({ where: { id: organizationId } });
}
function settings(organization: Awaited<ReturnType<typeof homeOrganization>>) {
  const theme = themeSchema.parse(organization.theme);
  return {
    version: organization.version,
    name: organization.name,
    description: organization.description,
    logoAssetId: theme.logoAssetId ?? null,
    logoPublic: !!theme.logoPublic,
    socialLinks: theme.publicHome?.socialLinks ?? defaultSocialLinks,
  };
}
home.get("/admin/home", async (req, res) =>
  res.json(settings(await homeOrganization(orgId(req)))),
);
home.patch("/admin/home", async (req, res) => {
  const input = homePatchSchema.parse(req.body);
  await homeOrganization(orgId(req));
  const saved = await transaction(async (tx) => {
    const current = await tx.organization.findUniqueOrThrow({
      where: { id: orgId(req) },
    });
    const theme = themeSchema.parse(current.theme);
    const logoId =
      input.logoAssetId !== undefined ? input.logoAssetId : theme.logoAssetId;
    if (input.logoPublic)
      ensure(
        logoId,
        400,
        "LOGO_REQUIRED",
        "Escolha um logo antes de publicá-lo.",
      );
    if (input.logoAssetId || input.logoPublic)
      ensure(
        await tx.asset.findFirst({
          where: {
            id: logoId!,
            organizationId: current.id,
            ownerMembershipId: null,
            purpose: "CORPORATE_LOGO",
          },
        }),
        404,
        "NOT_FOUND",
        "Logo corporativo não encontrado.",
      );
    const changed = await tx.organization.updateMany({
      where: { id: current.id, version: input.version },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        theme: {
          ...theme,
          ...(input.socialLinks !== undefined
            ? { publicHome: { socialLinks: input.socialLinks } }
            : {}),
          ...(input.logoAssetId !== undefined
            ? {
                logoAssetId: input.logoAssetId,
                ...(input.logoAssetId === null ? { logoPublic: false } : {}),
              }
            : {}),
          ...(input.logoPublic !== undefined
            ? { logoPublic: input.logoPublic && !!logoId }
            : {}),
        },
        version: { increment: 1 },
      },
    });
    ensure(
      changed.count,
      409,
      "VERSION_CONFLICT",
      "A página mudou. Recarregue os dados antes de salvar.",
    );
    await audit(
      tx,
      req,
      "home.settings.updated",
      "Organization",
      current.id,
      "Atualização da página pública",
    );
    return tx.organization.findUniqueOrThrow({ where: { id: current.id } });
  });
  res.json(settings(saved));
});
home.get("/organization/home", requireAuth, portal, async (req, res) =>
  res.json(await response(orgId(req), true)),
);
home.get("/public/assets/:id", async (req, res) => {
  const organization = await deploymentOrganization();
  ensure(organization, 404, "NOT_FOUND", "Arquivo não encontrado.");
  const assetId = id.parse(req.params.id);
  const theme = themeSchema.parse(organization.theme);
  const publishedIcon = await db.catalogLink.count({
    where: {
      organizationId: organization.id,
      ...publicWhere,
      icon: `asset:${assetId}`,
    },
  });
  const asset = await db.asset.findFirst({
    where: {
      id: assetId,
      organizationId: organization.id,
      ownerMembershipId: null,
      OR: [
        ...(publishedIcon ? [{ purpose: "CORPORATE_ICON" }] : []),
        ...(theme.logoPublic && theme.logoAssetId === assetId
          ? [{ purpose: "CORPORATE_LOGO" }]
          : []),
      ],
    },
  });
  ensure(asset, 404, "NOT_FOUND", "Arquivo não encontrado.");
  try {
    res
      .type(asset.mimeType)
      .set("Cache-Control", "no-store")
      .send(await storage.get(asset.storageKey));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT")
      throw new AppError(404, "NOT_FOUND", "Arquivo não encontrado.");
    throw error;
  }
});
