import { Router } from "express";
import { db, deploymentOrganization } from "./config.js";
import { requireAuth, portal } from "./auth.js";
import { orgId } from "./domain.js";
import { ensure, id, AppError } from "./rules.js";
import { storage } from "./storage.js";
import { themeSchema } from "./rules.js";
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
        organization?.description || "Gerar vendas é o nosso trabalho.",
      logoUrl: logo || "/brand/mosaico-logo.svg",
      logoLightUrl: logo || "/brand/mosaico-logo.svg",
    },
    links: links.map(({ section: _section, ...link }) => link),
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
