import { Router } from "express";
import { z } from "zod";
import { db, transaction } from "./config.js";
import { requireAuth, portal } from "./auth.js";
import { homeState, retainHomePositions } from "./home-state.js";
import { homeSnapshot } from "./home-projection.js";
import {
  id,
  version,
  ensure,
  validateOrder,
  themeSchema,
  validateTheme,
  styleSchema,
  validateStyle,
  stylePatchSchema,
  themePatchSchema,
  mergeOverrides,
  linkSchema,
  validateUrl,
} from "./rules.js";
import {
  addItem,
  getDashboard,
  bumpDashboard,
  validateIcon,
} from "./domain.js";
export const dashboard = Router();
dashboard.use("/me/dashboard", requireAuth, portal);
dashboard.get("/me/dashboard", async (req, res) => {
  const data = await getDashboard(req);
  const items = await db.dashboardItem.findMany({
    where: { dashboardId: data.id },
    include: {
      catalogLink: { include: { tags: { include: { tag: true } } } },
      personalLink: { include: { tags: { include: { tag: true } } } },
    },
    orderBy: [{ position: "asc" }, { id: "asc" }],
  });
  res.json({
    ...data,
    items: items
      .filter((item) => !(item.catalogLink || item.personalLink)?.archivedAt)
      .map((item) => ({
        ...item,
        link: item.catalogLink || item.personalLink,
        personal: !!item.personalLinkId,
      })),
    order: data.sections.map((section) => ({
      id: section.id,
      itemIds: items
        .filter((item) => item.dashboardSectionId === section.id)
        .map((item) => item.id),
    })),
  });
});
dashboard.post("/me/dashboard/items", async (req, res) => {
  const input = z
    .object({
      catalogLinkId: id.optional(),
      personalLinkId: id.optional(),
      dashboardSectionId: id.optional(),
      favorite: z.boolean().optional(),
    })
    .parse(req.body);
  res.status(201).json(await transaction((tx) => addItem(tx, req, input)));
});
dashboard.patch("/me/dashboard", async (req, res) => {
  const input = z
    .object({
      version,
      layout: z.enum(["grid", "list"]).optional(),
      mode: z.enum(["system", "light", "dark"]).optional(),
      density: z.enum(["comfortable", "compact"]).optional(),
      themeOverrides: themePatchSchema.optional(),
    })
    .parse(req.body);
  res.json(
    await transaction(async (tx) => {
      const data = await getDashboard(req, tx);
      const themeOverrides = input.themeOverrides
        ? themeSchema.parse(
            mergeOverrides(data.themeOverrides, input.themeOverrides),
          )
        : undefined;
      if (themeOverrides) validateTheme(themeOverrides);
      await bumpDashboard(tx, data.id, input.version);
      if (input.themeOverrides)
        for (const assetId of [
          input.themeOverrides.backgroundAssetId,
          input.themeOverrides.logoAssetId,
        ].filter(Boolean))
          ensure(
            await tx.asset.findFirst({
              where: {
                id: assetId!,
                organizationId: req.auth!.membership!.organizationId,
                OR: [
                  { ownerMembershipId: req.auth!.membershipId },
                  { ownerMembershipId: null },
                ],
              },
            }),
            404,
            "NOT_FOUND",
            "Imagem não encontrada.",
          );
      return tx.dashboard.update({
        where: { id: data.id },
        data: {
          layout: input.layout,
          mode: input.mode,
          density: input.density,
          themeOverrides,
        },
      });
    }),
  );
});
dashboard.post("/me/dashboard/sections", async (req, res) => {
  const input = z
    .object({ name: z.string().trim().min(1).max(60), version })
    .parse(req.body);
  res.status(201).json(
    await transaction(async (tx) => {
      const data = await getDashboard(req, tx);
      ensure(
        data.sections.length < 30,
        400,
        "LIMIT_REACHED",
        "Seu painel comporta até 30 grupos.",
      );
      await bumpDashboard(tx, data.id, input.version);
      return tx.dashboardSection.create({
        data: {
          dashboardId: data.id,
          name: input.name,
          position:
            Math.max(-1, ...data.sections.map((section) => section.position)) +
            1,
        },
      });
    }),
  );
});
dashboard.delete("/me/dashboard/sections/:id", async (req, res) => {
  const input = z.object({ version, targetSectionId: id }).parse(req.body);
  await transaction(async (tx) => {
    const data = await getDashboard(req, tx);
    const section = data.sections.find((s) => s.id === req.params.id);
    const target = data.sections.find((s) => s.id === input.targetSectionId);
    ensure(section, 404, "NOT_FOUND", "Grupo não encontrado.");
    ensure(
      !section.isDefault && target && target.id !== section.id,
      400,
      "INVALID_GROUP",
      "Escolha outro grupo; Geral é permanente.",
    );
    await bumpDashboard(tx, data.id, input.version);
    const existing = await tx.dashboardItem.aggregate({
      where: { dashboardSectionId: target.id },
      _max: { position: true },
    });
    const items = await tx.dashboardItem.findMany({
      where: { dashboardSectionId: section.id },
      orderBy: { position: "asc" },
    });
    for (const [position, item] of items.entries())
      await tx.dashboardItem.update({
        where: { id: item.id },
        data: {
          dashboardSectionId: target.id,
          position: (existing._max.position ?? -1) + 1 + position,
        },
      });
    await tx.dashboardSection.delete({ where: { id: section.id } });
  });
  res.json({ ok: true });
});
dashboard.put("/me/dashboard/order", async (req, res) => {
  const input = z
    .object({
      version,
      sections: z.array(z.object({ id, itemIds: z.array(id) })).max(30),
    })
    .parse(req.body);
  await transaction(async (tx) => {
    const data = await getDashboard(req, tx);
    const items = await tx.dashboardItem.findMany({
      where: { dashboardId: data.id },
    });
    validateOrder(
      data.sections.map((s) => s.id),
      input.sections.map((s) => s.id),
    );
    validateOrder(
      items.map((item) => item.id),
      input.sections.flatMap((s) => s.itemIds),
    );
    await bumpDashboard(tx, data.id, input.version);
    for (const [position, section] of input.sections.entries()) {
      await tx.dashboardSection.update({
        where: { id: section.id },
        data: { position },
      });
      for (const [itemPosition, itemId] of section.itemIds.entries())
        await tx.dashboardItem.update({
          where: { id: itemId },
          data: { dashboardSectionId: section.id, position: itemPosition },
        });
    }
  });
  res.json({ ok: true });
});
dashboard.patch("/me/dashboard/items/:id", async (req, res) => {
  const input = z
    .object({
      version,
      favorite: z.boolean().optional(),
      labelOverride: z.string().trim().max(100).nullable().optional(),
      styleOverrides: stylePatchSchema.optional(),
      personalLink: linkSchema.extend({ version }).optional(),
    })
    .parse(req.body);
  res.json(
    await transaction(async (tx) => {
      const data = await getDashboard(req, tx);
      const item = await tx.dashboardItem.findFirst({
        where: { id: id.parse(req.params.id), dashboardId: data.id },
        include: { catalogLink: true, personalLink: true },
      });
      ensure(item, 404, "NOT_FOUND", "Cartão não encontrado.");
      if (input.personalLink) {
        const link = item.personalLink;
        ensure(
          link && link.ownerMembershipId === req.auth!.membershipId,
          403,
          "FORBIDDEN",
          "Somente seus links pessoais podem ser alterados aqui.",
        );
        ensure(
          link.version === input.personalLink.version,
          409,
          "VERSION_CONFLICT",
          "O link mudou em outra sessão. Atualize antes de continuar.",
        );
        const personal = input.personalLink;
        const url = validateUrl(
          personal.url,
          req.auth!.membership!.organization.allowedInternalTargets,
        );
        await validateIcon(tx, req, personal.icon, true);
        await validateIcon(tx, req, personal.style.icon, true);
        validateStyle(personal.style);
        await tx.personalLink.update({
          where: { id: link.id },
          data: {
            title: personal.title,
            description: personal.description,
            url,
            normalizedUrl: url,
            icon: personal.icon,
            style: personal.style,
            version: { increment: 1 },
          },
        });
      }
      await validateIcon(
        tx,
        req,
        input.styleOverrides?.icon || undefined,
        true,
      );
      const styleOverrides = input.styleOverrides
        ? styleSchema.parse(
            mergeOverrides(item.styleOverrides, input.styleOverrides),
          )
        : undefined;
      if (styleOverrides)
        validateStyle(
          styleSchema.parse({
            ...((input.personalLink?.style ||
              (item.catalogLink || item.personalLink)?.style) as object),
            ...styleOverrides,
          }),
        );
      await bumpDashboard(tx, data.id, input.version);
      return tx.dashboardItem.update({
        where: { id: item.id },
        data: {
          favorite: input.favorite,
          labelOverride: input.labelOverride,
          styleOverrides,
        },
      });
    }),
  );
});
dashboard.patch("/me/dashboard/sections/:id", async (req, res) => {
  const input = z
    .object({
      version,
      name: z.string().trim().min(1).max(60).optional(),
      color: z
        .string()
        .regex(/^#[\da-f]{6}$/i)
        .optional(),
      collapsed: z.boolean().optional(),
    })
    .parse(req.body);
  res.json(
    await transaction(async (tx) => {
      const data = await getDashboard(req, tx);
      const section = data.sections.find((s) => s.id === req.params.id);
      ensure(section, 404, "NOT_FOUND", "Grupo não encontrado.");
      await bumpDashboard(tx, data.id, input.version);
      return tx.dashboardSection.update({
        where: { id: section.id },
        data: {
          name: input.name,
          color: input.color,
          collapsed: input.collapsed,
        },
      });
    }),
  );
});
dashboard.post("/me/dashboard/reset", async (req, res) => {
  const input = z
    .object({ version, scope: z.enum(["STYLE", "ORDER", "ALL"]) })
    .parse(req.body);
  await transaction(async (tx) => {
    const data = await getDashboard(req, tx);
    const before = await homeSnapshot(req, tx);
    const state = homeState.parse(data.homeOverrides);
    await bumpDashboard(tx, data.id, input.version);
    if (input.scope !== "ORDER") {
      for (const preference of Object.values(state.items)) {
        preference.styleOverrides = {};
        preference.labelOverride = null;
      }
      await tx.dashboard.update({
        where: { id: data.id },
        data: {
          themeOverrides: {},
          mode: "system",
          layout: "grid",
          density: "comfortable",
        },
      });
      await tx.dashboardItem.updateMany({
        where: { dashboardId: data.id },
        data: { styleOverrides: {}, labelOverride: null },
      });
    }
    const items = await tx.dashboardItem.findMany({
      where: { dashboardId: data.id },
      include: { catalogLink: true, personalLink: true },
      orderBy: [{ position: "asc" }, { id: "asc" }],
    });
    if (input.scope === "ALL") {
      const fallback = data.sections.find((s) => s.isDefault)!;
      state.categories = {};
      for (const category of await tx.catalogSection.findMany({
        where: { organizationId: req.auth!.membership!.organizationId },
      }))
        state.categories[category.id] = { targetId: fallback.id };
      state.order = [
        {
          id: fallback.id,
          itemIds: [
            ...new Set([
              ...before.order.flatMap((section) => section.itemIds),
              ...state.order.flatMap((section) => section.itemIds),
            ]),
          ],
        },
      ];
      for (const [position, item] of items.entries())
        await tx.dashboardItem.update({
          where: { id: item.id },
          data: { dashboardSectionId: fallback.id, position },
        });
      await tx.dashboardSection.deleteMany({
        where: { dashboardId: data.id, isDefault: false },
      });
      await tx.dashboardSection.update({
        where: { id: fallback.id },
        data: {
          name: "Geral",
          position: 0,
          collapsed: false,
          color: "#277254",
        },
      });
    }
    if (input.scope === "ORDER") {
      const current = await homeSnapshot(req, tx);
      const names = new Map(
        current.items.map((item) => [
          item.id,
          item.labelOverride || item.link.title,
        ]),
      );
      state.order = retainHomePositions(
        state.order,
        [...current.sections]
          .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
          .map((section) => ({
            id: section.id,
            itemIds: [
              ...current.order.find((s) => s.id === section.id)!.itemIds,
            ].sort((a, b) =>
              (names.get(a) || a).localeCompare(names.get(b) || b, "pt-BR"),
            ),
          })),
      );
      const sections = [...data.sections].sort((a, b) =>
        a.name.localeCompare(b.name, "pt-BR"),
      );
      for (const [position, section] of sections.entries()) {
        await tx.dashboardSection.update({
          where: { id: section.id },
          data: { position },
        });
        const ordered = items
          .filter((item) => item.dashboardSectionId === section.id)
          .sort((a, b) =>
            (
              a.labelOverride || (a.catalogLink || a.personalLink)!.title
            ).localeCompare(
              b.labelOverride || (b.catalogLink || b.personalLink)!.title,
              "pt-BR",
            ),
          );
        for (const [itemPosition, item] of ordered.entries())
          await tx.dashboardItem.update({
            where: { id: item.id },
            data: { position: itemPosition },
          });
      }
    }
    await tx.dashboard.update({
      where: { id: data.id },
      data: { homeOverrides: state },
    });
  });
  res.json({ ok: true });
});
dashboard.delete("/me/dashboard/items/:id", async (req, res) => {
  const input = z.object({ version }).parse(req.body);
  await transaction(async (tx) => {
    const data = await getDashboard(req, tx);
    const item = await tx.dashboardItem.findFirst({
      where: { id: id.parse(req.params.id), dashboardId: data.id },
    });
    ensure(item, 404, "NOT_FOUND", "Cartão não encontrado.");
    await bumpDashboard(tx, data.id, input.version);
    await tx.dashboardItem.delete({ where: { id: item.id } });
  });
  res.json({ ok: true });
});
