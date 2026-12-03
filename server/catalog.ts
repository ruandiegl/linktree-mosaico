import { Router } from "express";
import { z } from "zod";
import { db, transaction } from "./config.js";
import { requireAuth, portal, roles, audit } from "./auth.js";
import {
  ensure,
  id,
  version,
  linkSchema,
  validateUrl,
  validateStyle,
  normalize,
  validateOrder,
} from "./rules.js";
import {
  orgId,
  memberId,
  editorRoles,
  addItem,
  page,
  validateIcon,
} from "./domain.js";

export const catalog = Router();
catalog.use(
  ["/catalog", "/admin/catalog", "/me/links", "/me/tags"],
  requireAuth,
  portal,
);
catalog.use("/admin/catalog", roles(...editorRoles));
catalog.get("/admin/catalog/responsibles", async (req, res) =>
  res.json(
    await db.membership.findMany({
      where: {
        organizationId: orgId(req),
        status: "ACTIVE",
        role: { in: editorRoles },
        user: { status: "ACTIVE" },
      },
      select: { id: true, user: { select: { displayName: true } } },
      orderBy: { id: "asc" },
    }),
  ),
);
catalog.get("/admin/catalog/order", async (req, res) => {
  const [organization, sections, links] = await db.$transaction([
    db.organization.findUniqueOrThrow({
      where: { id: orgId(req) },
      select: { version: true },
    }),
    db.catalogSection.findMany({
      where: { organizationId: orgId(req) },
      select: { id: true, name: true, archivedAt: true },
      orderBy: [{ position: "asc" }, { id: "asc" }],
    }),
    db.catalogLink.findMany({
      where: { organizationId: orgId(req) },
      select: { id: true, title: true, sectionId: true, archivedAt: true },
      orderBy: [{ position: "asc" }, { id: "asc" }],
    }),
  ]);
  res.json({ ...organization, sections, links });
});
const tagInclude = { tags: { include: { tag: true } } } as const;
catalog.get(["/catalog/links", "/admin/catalog/links"], async (req, res) => {
  const administrative = req.path.startsWith("/admin");
  const rows = await db.catalogLink.findMany({
    where: {
      organizationId: orgId(req),
      ...(administrative && req.query.homepage === "true"
        ? { showOnHomepage: true }
        : {}),
      ...(!administrative || req.query.status !== "archived"
        ? { archivedAt: null }
        : { archivedAt: { not: null } }),
      ...(req.query.sectionId
        ? { sectionId: id.parse(req.query.sectionId) }
        : {}),
      ...(req.query.featured === "true" ? { featured: true } : {}),
    },
    include: {
      ...tagInclude,
      section: true,
      items: {
        where: { dashboard: { membershipId: memberId(req) } },
        select: { id: true, favorite: true },
      },
    },
    orderBy: [{ position: "asc" }, { title: "asc" }, { id: "asc" }],
  });
  res.json(page(rows, req.query));
});
catalog.get(
  ["/catalog/sections", "/admin/catalog/sections"],
  async (req, res) =>
    res.json(
      await db.catalogSection.findMany({
        where: {
          organizationId: orgId(req),
          ...(req.path.startsWith("/admin") && req.query.status === "all"
            ? {}
            : { archivedAt: null }),
        },
        orderBy: [{ position: "asc" }, { id: "asc" }],
      }),
    ),
);
catalog.get("/me/links", async (req, res) =>
  res.json(
    page(
      await db.personalLink.findMany({
        where: {
          ownerMembershipId: memberId(req),
          archivedAt: req.query.status === "archived" ? { not: null } : null,
        },
        include: {
          ...tagInclude,
          items: {
            where: { dashboard: { membershipId: memberId(req) } },
            select: { id: true, favorite: true },
          },
        },
        orderBy: [{ title: "asc" }, { id: "asc" }],
      }),
      req.query,
    ),
  ),
);

for (const personal of [false, true]) {
  const prefix = personal ? "/me/links" : "/admin/catalog/links";
  for (const method of ["post", "patch"] as const)
    catalog[method](
      prefix + (method === "patch" ? "/:id" : ""),
      async (req, res) => {
        const input = linkSchema.parse(req.body);
        const linkId = method === "patch" ? id.parse(req.params.id) : undefined;
        if (linkId) version.parse(input.version);
        const url = validateUrl(
          input.url,
          req.auth!.membership!.organization.allowedInternalTargets,
        );
        validateStyle(input.style);
        const result = await transaction(async (tx) => {
          const scope = personal
            ? { ownerMembershipId: memberId(req) }
            : { organizationId: orgId(req) };
          const existing = linkId
            ? personal
              ? await tx.personalLink.findFirst({
                  where: { id: linkId, ...scope },
                })
              : await tx.catalogLink.findFirst({
                  where: { id: linkId, ...scope },
                })
            : null;
          ensure(!linkId || existing, 404, "NOT_FOUND", "Link não encontrado.");
          await validateIcon(tx, req, input.icon, personal);
          await validateIcon(tx, req, input.style.icon, personal);
          ensure(
            !existing || existing.version === input.version,
            409,
            "VERSION_CONFLICT",
            "O link mudou. Atualize a página.",
          );
          const tags = await tx.tag.findMany({
            where: {
              id: { in: input.tagIds },
              organizationId: orgId(req),
              ownerMembershipId: personal ? memberId(req) : null,
            },
          });
          ensure(
            tags.length === new Set(input.tagIds).size,
            404,
            "NOT_FOUND",
            "Uma tag não pertence a este contexto.",
          );
          const base = {
            title: input.title,
            description: input.description,
            url,
            normalizedUrl: url,
            icon: input.icon,
            style: input.style,
          };
          let saved;
          if (personal) {
            if (!existing)
              ensure(
                (await tx.personalLink.count({
                  where: { ownerMembershipId: memberId(req), archivedAt: null },
                })) < 500,
                400,
                "LIMIT_REACHED",
                "Limite de 500 links pessoais ativos.",
              );
            saved = existing
              ? await tx.personalLink.update({
                  where: { id: linkId },
                  data: { ...base, version: { increment: 1 } },
                })
              : await tx.personalLink.create({
                  data: { ...base, ownerMembershipId: memberId(req) },
                });
          } else {
            const section = await tx.catalogSection.findFirst({
              where: {
                organizationId: orgId(req),
                archivedAt: null,
                ...(input.sectionId
                  ? { id: input.sectionId }
                  : { isDefault: true }),
              },
            });
            ensure(section, 404, "NOT_FOUND", "Grupo oficial não encontrado.");
            const responsible = await tx.membership.findFirst({
              where: {
                id:
                  input.responsibleMembershipId ||
                  (existing && "responsibleMembershipId" in existing
                    ? existing.responsibleMembershipId
                    : memberId(req)),
                organizationId: orgId(req),
                status: "ACTIVE",
                role: { in: editorRoles },
                user: { status: "ACTIVE" },
              },
            });
            ensure(
              responsible,
              400,
              "INVALID_RESPONSIBLE",
              "Escolha um responsável ativo com papel de editor ou superior.",
            );
            if (!existing)
              ensure(
                (await tx.catalogLink.count({
                  where: { organizationId: orgId(req), archivedAt: null },
                })) < 2000,
                400,
                "LIMIT_REACHED",
                "Limite de 2.000 links oficiais ativos.",
              );
            const data = {
              ...base,
              visibility:
                input.visibility ??
                (existing && "visibility" in existing
                  ? existing.visibility
                  : "PRIVATE"),
              showOnHomepage:
                input.showOnHomepage ??
                (existing && "showOnHomepage" in existing
                  ? existing.showOnHomepage
                  : false),
              sectionId: section.id,
              responsibleMembershipId: responsible.id,
              featured: input.featured,
              seedOnboarding: input.seedOnboarding,
              lastReviewedAt: new Date(),
            };
            if (data.visibility === "PUBLIC") validateUrl(url);
            saved = existing
              ? await tx.catalogLink.update({
                  where: { id: linkId },
                  data: { ...data, version: { increment: 1 } },
                })
              : await tx.catalogLink.create({
                  data: {
                    ...data,
                    organizationId: orgId(req),
                    createdById: req.auth!.userId,
                    position:
                      ((
                        await tx.catalogLink.aggregate({
                          where: { organizationId: orgId(req) },
                          _max: { position: true },
                        })
                      )._max.position ?? -1) + 1,
                  },
                });
            await audit(
              tx,
              req,
              existing ? "catalog.link.updated" : "catalog.link.created",
              "CatalogLink",
              saved.id,
              "",
              {
                visibility: data.visibility,
                showOnHomepage: data.showOnHomepage,
              },
            );
          }
          const reference = personal
            ? { personalLinkId: saved.id }
            : { catalogLinkId: saved.id };
          await tx.linkTag.deleteMany({ where: reference });
          if (tags.length)
            await tx.linkTag.createMany({
              data: tags.map((tag) => ({ tagId: tag.id, ...reference })),
            });
          if (personal && input.addToDashboard && !existing)
            await addItem(tx, req, {
              personalLinkId: saved.id,
              dashboardSectionId: input.dashboardSectionId,
            });
          const duplicate = personal
            ? await tx.personalLink.count({
                where: {
                  ownerMembershipId: memberId(req),
                  normalizedUrl: url,
                  id: { not: saved.id },
                },
              })
            : await tx.catalogLink.count({
                where: {
                  organizationId: orgId(req),
                  normalizedUrl: url,
                  id: { not: saved.id },
                },
              });
          return { ...saved, duplicate: duplicate > 0 };
        });
        res.status(method === "post" ? 201 : 200).json(result);
      },
    );
  for (const action of ["archive", "restore"])
    catalog.post(`${prefix}/:id/${action}`, async (req, res) => {
      const targetId = id.parse(req.params.id);
      const input = z.object({ version }).parse(req.body);
      await transaction(async (tx) => {
        const link = personal
          ? await tx.personalLink.findFirst({
              where: { id: targetId, ownerMembershipId: memberId(req) },
            })
          : await tx.catalogLink.findFirst({
              where: { id: targetId, organizationId: orgId(req) },
            });
        ensure(link, 404, "NOT_FOUND", "Link não encontrado.");
        ensure(
          link.version === input.version,
          409,
          "VERSION_CONFLICT",
          "O link mudou. Atualize a página.",
        );
        if (action === "restore" && link.archivedAt) {
          const count = personal
            ? await tx.personalLink.count({
                where: { ownerMembershipId: memberId(req), archivedAt: null },
              })
            : await tx.catalogLink.count({
                where: { organizationId: orgId(req), archivedAt: null },
              });
          ensure(
            count < (personal ? 500 : 2000),
            400,
            "LIMIT_REACHED",
            "O limite de links ativos foi atingido.",
          );
        }
        const data = {
          archivedAt: action === "archive" ? new Date() : null,
          version: { increment: 1 },
        };
        if (personal)
          await tx.personalLink.update({ where: { id: targetId }, data });
        else {
          const section = await tx.catalogSection.findUnique({
            where: { id: (link as { sectionId: string }).sectionId },
          });
          const fallback = section?.archivedAt
            ? await tx.catalogSection.findFirst({
                where: {
                  organizationId: orgId(req),
                  isDefault: true,
                  archivedAt: null,
                },
              })
            : null;
          await tx.catalogLink.update({
            where: { id: targetId },
            data: { ...data, ...(fallback ? { sectionId: fallback.id } : {}) },
          });
          await audit(
            tx,
            req,
            `catalog.link.${action}`,
            "CatalogLink",
            targetId,
          );
        }
      });
      res.json({ ok: true });
    });
}
for (const method of ["post", "patch"] as const)
  catalog[method](
    "/admin/catalog/sections" + (method === "patch" ? "/:id" : ""),
    async (req, res) => {
      const input = z
        .object({
          name: z.string().trim().min(1).max(60),
          description: z.string().max(300).default(""),
          version: version.optional(),
        })
        .parse(req.body);
      res.json(
        await transaction(async (tx) => {
          const section =
            method === "patch"
              ? await tx.catalogSection.findFirst({
                  where: {
                    id: id.parse(req.params.id),
                    organizationId: orgId(req),
                  },
                })
              : null;
          ensure(
            method !== "patch" || section,
            404,
            "NOT_FOUND",
            "Grupo não encontrado.",
          );
          ensure(
            !section || section.version === input.version,
            409,
            "VERSION_CONFLICT",
            "O grupo mudou.",
          );
          const saved = section
            ? await tx.catalogSection.update({
                where: { id: section.id },
                data: {
                  name: input.name,
                  description: input.description,
                  version: { increment: 1 },
                },
              })
            : await tx.catalogSection.create({
                data: {
                  name: input.name,
                  description: input.description,
                  organizationId: orgId(req),
                  position:
                    ((
                      await tx.catalogSection.aggregate({
                        where: { organizationId: orgId(req) },
                        _max: { position: true },
                      })
                    )._max.position ?? -1) + 1,
                },
              });
          await audit(
            tx,
            req,
            "catalog.section.saved",
            "CatalogSection",
            saved.id,
          );
          return saved;
        }),
      );
    },
  );
for (const action of ["archive", "restore"])
  catalog.post(`/admin/catalog/sections/:id/${action}`, async (req, res) => {
    const input = z
      .object({ version, targetSectionId: id.optional() })
      .parse(req.body);
    await transaction(async (tx) => {
      const section = await tx.catalogSection.findFirst({
        where: { id: id.parse(req.params.id), organizationId: orgId(req) },
      });
      ensure(section, 404, "NOT_FOUND", "Grupo não encontrado.");
      ensure(
        !section.isDefault && section.version === input.version,
        409,
        "CONFLICT",
        "O grupo padrão não pode ser arquivado ou o grupo mudou.",
      );
      if (
        action === "archive" &&
        (await tx.catalogLink.count({ where: { sectionId: section.id } }))
      ) {
        const target = input.targetSectionId
          ? await tx.catalogSection.findFirst({
              where: {
                id: input.targetSectionId,
                organizationId: orgId(req),
                archivedAt: null,
              },
            })
          : null;
        ensure(
          target && target.id !== section.id,
          400,
          "REALLOCATION_REQUIRED",
          "Escolha outro grupo ativo para os links.",
        );
        await tx.catalogLink.updateMany({
          where: { sectionId: section.id },
          data: { sectionId: target.id, version: { increment: 1 } },
        });
      }
      await tx.catalogSection.update({
        where: { id: section.id },
        data: {
          archivedAt: action === "archive" ? new Date() : null,
          version: { increment: 1 },
        },
      });
      await audit(
        tx,
        req,
        `catalog.section.${action}`,
        "CatalogSection",
        section.id,
      );
    });
    res.json({ ok: true });
  });
catalog.put("/admin/catalog/order", async (req, res) => {
  const input = z
    .object({ version, sectionIds: z.array(id), linkIds: z.array(id) })
    .parse(req.body);
  await transaction(async (tx) => {
    const changed = await tx.organization.updateMany({
      where: { id: orgId(req), version: input.version },
      data: { version: { increment: 1 } },
    });
    ensure(changed.count, 409, "VERSION_CONFLICT", "A organização mudou.");
    const sections = await tx.catalogSection.findMany({
      where: { organizationId: orgId(req) },
    });
    const links = await tx.catalogLink.findMany({
      where: { organizationId: orgId(req) },
    });
    validateOrder(
      sections.map((x) => x.id),
      input.sectionIds,
    );
    validateOrder(
      links.map((x) => x.id),
      input.linkIds,
    );
    for (const [position, itemId] of input.sectionIds.entries())
      await tx.catalogSection.update({
        where: { id: itemId },
        data: { position, version: { increment: 1 } },
      });
    for (const [position, itemId] of input.linkIds.entries())
      await tx.catalogLink.update({
        where: { id: itemId },
        data: { position, version: { increment: 1 } },
      });
    await audit(tx, req, "catalog.reordered", "Organization", orgId(req));
  });
  res.json({ ok: true });
});
for (const personal of [false, true]) {
  const prefix = personal ? "/me/tags" : "/admin/catalog/tags";
  const where = (req: import("express").Request) => ({
    organizationId: orgId(req),
    ownerMembershipId: personal ? memberId(req) : null,
  });
  catalog.get(personal ? prefix : ["/catalog/tags", prefix], async (req, res) =>
    res.json(
      await db.tag.findMany({ where: where(req), orderBy: { name: "asc" } }),
    ),
  );
  catalog.post(prefix, async (req, res) => {
    const { name } = z
      .object({ name: z.string().trim().min(1).max(30) })
      .parse(req.body);
    res.status(201).json(
      await transaction(async (tx) => {
        const tag = await tx.tag.create({
          data: { ...where(req), name, normalizedName: normalize(name) },
        });
        if (!personal)
          await audit(tx, req, "catalog.tag.created", "Tag", tag.id);
        return tag;
      }),
    );
  });
  catalog.patch(`${prefix}/:id`, async (req, res) => {
    const { name } = z
      .object({ name: z.string().trim().min(1).max(30) })
      .parse(req.body);
    res.json(
      await transaction(async (tx) => {
        const tag = await tx.tag.findFirst({
          where: { id: id.parse(req.params.id), ...where(req) },
        });
        ensure(tag, 404, "NOT_FOUND", "Tag não encontrada.");
        const saved = await tx.tag.update({
          where: { id: tag.id },
          data: { name, normalizedName: normalize(name) },
        });
        if (!personal)
          await audit(tx, req, "catalog.tag.updated", "Tag", tag.id);
        return saved;
      }),
    );
  });
  catalog.delete(`${prefix}/:id`, async (req, res) => {
    await transaction(async (tx) => {
      const tag = await tx.tag.findFirst({
        where: { id: id.parse(req.params.id), ...where(req) },
      });
      ensure(tag, 404, "NOT_FOUND", "Tag não encontrada.");
      await tx.tag.delete({ where: { id: tag.id } });
      if (!personal) await audit(tx, req, "catalog.tag.deleted", "Tag", tag.id);
    });
    res.json({ ok: true });
  });
}
