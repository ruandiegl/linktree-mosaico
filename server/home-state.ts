import { z } from "zod";
import type { Request } from "express";
import type { Tx } from "./config.js";
import { id, styleSchema, ensure } from "./rules.js";

export const homeState = z.object({
  items: z
    .record(
      id,
      z.object({
        hidden: z.boolean().optional(),
        favorite: z.boolean().optional(),
        labelOverride: z.string().nullable().optional(),
        styleOverrides: styleSchema.optional(),
      }),
    )
    .default({}),
  categories: z
    .record(
      id,
      z.object({
        name: z.string().optional(),
        targetId: id.optional(),
        sectionId: id.optional(),
      }),
    )
    .default({}),
  order: z.array(z.object({ id, itemIds: z.array(id) })).default([]),
});

// Keep slots omitted by the active projection until those catalog rows return.
export function retainHomePositions(
  previous: { id: string; itemIds: string[] }[],
  next: { id: string; itemIds: string[] }[],
) {
  const submitted = new Set(next.flatMap((section) => section.itemIds));
  const result = next.map((section) => ({
    ...section,
    itemIds: [...section.itemIds],
  }));
  for (const [sectionIndex, section] of previous.entries()) {
    const current = result.find((entry) => entry.id === section.id);
    if (current) {
      for (const [itemIndex, item] of section.itemIds.entries())
        if (!submitted.has(item))
          current.itemIds.splice(
            Math.min(itemIndex, current.itemIds.length),
            0,
            item,
          );
    } else
      result.splice(Math.min(sectionIndex, result.length), 0, {
        id: section.id,
        itemIds: section.itemIds.filter((item) => !submitted.has(item)),
      });
  }
  return result;
}

// A projected company category is materialized only when adding an inclusion to it.
export async function homeSection(tx: Tx, req: Request, requested: string) {
  const dashboard = await tx.dashboard.findUniqueOrThrow({
    where: { membershipId: req.auth!.membershipId! },
    include: { sections: true },
  });
  if (dashboard.sections.some((s) => s.id === requested)) return requested;
  const state = homeState.parse(dashboard.homeOverrides);
  const existing = state.categories[requested]?.sectionId;
  if (existing && dashboard.sections.some((s) => s.id === existing))
    return existing;
  const category = await tx.catalogSection.findFirst({
    where: {
      id: requested,
      organizationId: req.auth!.membership!.organizationId,
      archivedAt: null,
    },
  });
  ensure(
    category && !state.categories[requested]?.targetId,
    404,
    "NOT_FOUND",
    "Categoria não encontrada.",
  );
  ensure(
    dashboard.sections.length < 30,
    400,
    "LIMIT_REACHED",
    "Seu espaço comporta até 30 categorias pessoais.",
  );
  const section = await tx.dashboardSection.create({
    data: {
      dashboardId: dashboard.id,
      name: state.categories[requested]?.name || category.name,
      position: dashboard.sections.length,
    },
  });
  state.categories[requested] = {
    ...state.categories[requested],
    sectionId: section.id,
  };
  await tx.dashboard.update({
    where: { id: dashboard.id },
    data: { homeOverrides: state },
  });
  return section.id;
}
