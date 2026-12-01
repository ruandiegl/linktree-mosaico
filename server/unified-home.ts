import { homeSnapshot } from "./home-projection.js";
import { Router } from "express";
import { transaction } from "./config.js";
import { requireAuth, portal } from "./auth.js";
import { getDashboard, orgId } from "./domain.js";
import { bumpDashboard, validateIcon, addItem } from "./domain.js";
import { homeState, retainHomePositions } from "./home-state.js";
import { z } from "zod";
import {
  id,
  version,
  ensure,
  stylePatchSchema,
  styleSchema,
  mergeOverrides,
  validateStyle,
  validateOrder,
} from "./rules.js";

export const unifiedHome = Router();
unifiedHome.use("/me/home", requireAuth, portal);

unifiedHome.get("/me/home", async (req, res) =>
  res.json(await transaction((tx) => homeSnapshot(req, tx))),
);

const preferencePatch = z.object({
  version,
  favorite: z.boolean().optional(),
  hidden: z.boolean().optional(),
  labelOverride: z.string().trim().max(100).nullable().optional(),
  styleOverrides: stylePatchSchema.optional(),
});
for (const method of ["patch", "delete"] as const)
  unifiedHome[method]("/me/home/items/:id", async (req, res) => {
    const input = preferencePatch.parse({
      ...req.body,
      ...(method === "delete" ? { hidden: true } : {}),
    });
    const target = id.parse(req.params.id);
    await transaction(async (tx) => {
      const data = await homeSnapshot(req, tx);
      const dashboard = await getDashboard(req, tx);
      const state = homeState.parse(dashboard.homeOverrides);
      const inclusion = await tx.dashboardItem.findFirst({
        where: {
          dashboardId: data.id,
          OR: [{ catalogLinkId: target }, { personalLinkId: target }],
        },
        include: {
          personalLink: true,
          catalogLink: { include: { section: true } },
        },
      });
      const link =
        inclusion?.personalLink ||
        inclusion?.catalogLink ||
        (await tx.catalogLink.findFirst({
          where: {
            id: target,
            organizationId: orgId(req),
            archivedAt: null,
            section: { archivedAt: null },
            showOnHomepage: true,
          },
        }));
      ensure(
        link && !link.archivedAt && !inclusion?.catalogLink?.section.archivedAt,
        404,
        "NOT_FOUND",
        "Link não encontrado.",
      );
      await validateIcon(
        tx,
        req,
        input.styleOverrides?.icon || undefined,
        true,
      );
      const previous =
        inclusion?.styleOverrides || state.items[target]?.styleOverrides || {};
      const style = input.styleOverrides
        ? styleSchema.parse(mergeOverrides(previous, input.styleOverrides))
        : undefined;
      if (style)
        validateStyle(
          styleSchema.parse({ ...(link.style as object), ...style }),
        );
      await bumpDashboard(tx, data.id, input.version);
      if (inclusion)
        await tx.dashboardItem.update({
          where: { id: inclusion.id },
          data: {
            favorite: input.favorite,
            labelOverride: input.labelOverride,
            styleOverrides: style,
          },
        });
      state.items[target] = {
        ...state.items[target],
        ...(input.hidden !== undefined ? { hidden: input.hidden } : {}),
        ...(!inclusion
          ? {
              ...(input.favorite !== undefined
                ? { favorite: input.favorite }
                : {}),
              ...(input.labelOverride !== undefined
                ? { labelOverride: input.labelOverride }
                : {}),
              ...(style ? { styleOverrides: style } : {}),
            }
          : {}),
      };
      await tx.dashboard.update({
        where: { id: data.id },
        data: { homeOverrides: state },
      });
    });
    res.json({ ok: true });
  });

unifiedHome.get("/me/home/saved", async (req, res) => {
  const data = await transaction(async (tx) => {
    const home = await homeSnapshot(req, tx);
    const visible = home.items.map((item) => item.id);
    const select = {
      id: true,
      title: true,
      description: true,
      url: true,
      icon: true,
    } as const;
    const personal = await tx.personalLink.findMany({
      where: {
        ownerMembershipId: req.auth!.membershipId!,
        archivedAt: null,
        id: { notIn: visible },
      },
      select,
      orderBy: [{ title: "asc" }, { id: "asc" }],
    });
    const official = await tx.catalogLink.findMany({
      where: {
        organizationId: orgId(req),
        archivedAt: null,
        section: { archivedAt: null },
        id: { notIn: visible },
      },
      select,
      orderBy: [{ title: "asc" }, { id: "asc" }],
    });
    return [
      ...personal.map((link) => ({ ...link, personal: true })),
      ...official.map((link) => ({ ...link, personal: false })),
    ];
  });
  res.json(data);
});

unifiedHome.post("/me/home/items", async (req, res) => {
  const input = z
    .object({
      version,
      catalogLinkId: id.optional(),
      personalLinkId: id.optional(),
      dashboardSectionId: id.optional(),
    })
    .parse(req.body);
  await transaction(async (tx) => {
    const data = await getDashboard(req, tx);
    ensure(
      data.version === input.version,
      409,
      "VERSION_CONFLICT",
      "Sua página mudou. Atualize antes de continuar.",
    );
    ensure(
      !!input.catalogLinkId !== !!input.personalLinkId,
      400,
      "INVALID_REFERENCE",
      "Escolha um único link.",
    );
    const state = homeState.parse(data.homeOverrides);
    const target = input.catalogLinkId || input.personalLinkId!;
    const projected =
      input.catalogLinkId &&
      (await tx.catalogLink.findFirst({
        where: {
          id: input.catalogLinkId,
          organizationId: orgId(req),
          archivedAt: null,
          section: { archivedAt: null },
          showOnHomepage: true,
        },
      }));
    if (!projected) {
      const included = await addItem(tx, req, input);
      const preference = state.items[target];
      if (preference)
        await tx.dashboardItem.update({
          where: { id: included.id },
          data: {
            favorite: preference.favorite,
            labelOverride: preference.labelOverride,
            styleOverrides: preference.styleOverrides,
          },
        });
    } else await bumpDashboard(tx, data.id, input.version);
    // addItem may have materialized a company category; preserve that mapping.
    const latest = await getDashboard(req, tx);
    if (latest.version === data.version)
      await bumpDashboard(tx, data.id, input.version);
    const updated = homeState.parse(latest.homeOverrides);
    updated.items[target] = { ...updated.items[target], hidden: false };
    await tx.dashboard.update({
      where: { id: data.id },
      data: { homeOverrides: updated },
    });
    if (input.dashboardSectionId) {
      const home = await homeSnapshot(req, tx);
      ensure(
        home.sections.some((s) => s.id === input.dashboardSectionId),
        404,
        "NOT_FOUND",
        "Categoria não encontrada.",
      );
      updated.order = retainHomePositions(
        updated.order,
        home.order.map((s) => ({
          ...s,
          itemIds: [
            ...s.itemIds.filter((id) => id !== target),
            ...(s.id === input.dashboardSectionId ? [target] : []),
          ],
        })),
      );
      await tx.dashboard.update({
        where: { id: data.id },
        data: { homeOverrides: updated },
      });
    }
  });
  res.status(201).json({ ok: true });
});

unifiedHome.put("/me/home/order", async (req, res) => {
  const input = z
    .object({
      version,
      sections: z
        .array(z.object({ id, itemIds: z.array(id).max(2500) }))
        .max(300),
    })
    .parse(req.body);
  await transaction(async (tx) => {
    const data = await homeSnapshot(req, tx);
    await bumpDashboard(tx, data.id, input.version);
    validateOrder(
      data.order.map((s) => s.id),
      input.sections.map((s) => s.id),
    );
    validateOrder(
      data.order.flatMap((s) => s.itemIds),
      input.sections.flatMap((s) => s.itemIds),
    );
    const state = homeState.parse(data.homeOverrides);
    // Keep dormant positions too: archived or unpublished company rows may return later.
    state.order = retainHomePositions(state.order, input.sections);
    await tx.dashboard.update({
      where: { id: data.id },
      data: { homeOverrides: state },
    });
  });
  res.json({ ok: true });
});

for (const method of ["patch", "delete"] as const)
  unifiedHome[method]("/me/home/sections/:id", async (req, res) => {
    const input = z
      .object({
        version,
        name: z.string().trim().min(1).max(60).optional(),
        targetSectionId: id.optional(),
      })
      .parse(req.body);
    const targetId = id.parse(req.params.id);
    await transaction(async (tx) => {
      const data = await homeSnapshot(req, tx);
      const section = data.sections.find((s) => s.id === targetId);
      ensure(section, 404, "NOT_FOUND", "Categoria não encontrada.");
      const state = homeState.parse(data.homeOverrides);
      const storedId = state.categories[targetId]?.sectionId || targetId;
      const stored = await tx.dashboardSection.findFirst({
        where: { id: storedId, dashboardId: data.id },
      });
      await bumpDashboard(tx, data.id, input.version);
      if (method === "patch") {
        ensure(
          input.name,
          400,
          "INVALID_GROUP",
          "Informe o nome da categoria.",
        );
        if (stored)
          await tx.dashboardSection.update({
            where: { id: stored.id },
            data: { name: input.name },
          });
        state.categories[targetId] = {
          ...state.categories[targetId],
          name: input.name,
        };
      } else {
        const destination = data.sections.find(
          (s) => s.id === input.targetSectionId,
        );
        ensure(
          !section.isDefault && destination && destination.id !== targetId,
          400,
          "INVALID_GROUP",
          "Escolha outra categoria; Geral é permanente.",
        );
        const destinationStored =
          state.categories[destination.id]?.sectionId || destination.id;
        ensure(
          await tx.dashboardSection.findFirst({
            where: { id: destinationStored, dashboardId: data.id },
          }),
          400,
          "INVALID_GROUP",
          "Escolha uma categoria pessoal de destino.",
        );
        if (stored) {
          const max = await tx.dashboardItem.aggregate({
            where: { dashboardSectionId: destinationStored },
            _max: { position: true },
          });
          const rows = await tx.dashboardItem.findMany({
            where: { dashboardSectionId: stored.id },
            orderBy: { position: "asc" },
          });
          for (const [index, item] of rows.entries())
            await tx.dashboardItem.update({
              where: { id: item.id },
              data: {
                dashboardSectionId: destinationStored,
                position: (max._max.position ?? -1) + 1 + index,
              },
            });
          await tx.dashboardSection.delete({ where: { id: stored.id } });
        }
        const moved = [
          ...new Set([
            ...(data.order.find((s) => s.id === targetId)?.itemIds || []),
            ...(state.order.find((s) => s.id === targetId)?.itemIds || []),
          ]),
        ];
        state.order = retainHomePositions(
          state.order.filter((s) => s.id !== targetId),
          data.order
            .filter((s) => s.id !== targetId)
            .map((s) =>
              s.id === destination.id
                ? { ...s, itemIds: [...s.itemIds, ...moved] }
                : s,
            ),
        );
        state.categories[targetId] = {
          ...state.categories[targetId],
          targetId: destination.id,
        };
        for (const category of Object.values(state.categories))
          if (category.targetId === targetId)
            category.targetId = destination.id;
      }
      await tx.dashboard.update({
        where: { id: data.id },
        data: { homeOverrides: state },
      });
    });
    res.json({ ok: true });
  });
