import type { Request } from "express";
import type { Tx } from "./config.js";
import { getDashboard, orgId } from "./domain.js";
import { homeState } from "./home-state.js";

export async function homeSnapshot(req: Request, tx: Tx) {
  const dashboard = await getDashboard(req, tx);
  const state = homeState.parse(dashboard.homeOverrides);
  const categoryId = (id: string) =>
    Object.entries(state.categories).find(
      ([, value]) => value.sectionId === id,
    )?.[0] || id;
  const sectionId = (id: string) => state.categories[id]?.targetId || id;
  const inclusions = await tx.dashboardItem.findMany({
    where: { dashboardId: dashboard.id },
    include: { personalLink: true },
    orderBy: [{ position: "asc" }, { id: "asc" }],
  });
  const official = await tx.catalogLink.findMany({
    where: {
      organizationId: orgId(req),
      OR: [
        { showOnHomepage: true },
        {
          id: {
            in: inclusions.flatMap((i) =>
              i.catalogLinkId ? [i.catalogLinkId] : [],
            ),
          },
        },
      ],
    },
    include: { section: true },
    orderBy: [{ position: "asc" }, { id: "asc" }],
  });
  const projected = official.filter(
    (link) =>
      link.showOnHomepage && !link.archivedAt && !link.section.archivedAt,
  );
  const sections = dashboard.sections.map((s) => ({
    ...s,
    id: categoryId(s.id),
  }));
  for (const link of projected) {
    if (
      !inclusions.some((i) => i.catalogLinkId === link.id) &&
      !sections.some((s) => s.id === link.sectionId) &&
      !state.categories[link.sectionId]?.targetId
    )
      sections.push({
        ...dashboard.sections[0],
        id: link.sectionId,
        name: link.section.name,
        position: link.section.position,
        isDefault: false,
      });
  }
  const items = inclusions.flatMap((item) => {
    const link =
      item.personalLink || official.find((l) => l.id === item.catalogLinkId);
    if (!link) return [];
    return [
      {
        ...item,
        id: link.id,
        dashboardSectionId: sectionId(categoryId(item.dashboardSectionId)),
        inclusionId: item.id,
        link,
        personal: !!item.personalLinkId,
        available:
          !link.archivedAt &&
          (!("section" in link) || !link.section.archivedAt),
      },
    ];
  });
  const all = [
    ...items,
    ...projected
      .filter((link) => !items.some((i) => i.id === link.id))
      .map((link) => ({
        id: link.id,
        inclusionId: undefined,
        catalogLinkId: link.id,
        personalLinkId: null,
        dashboardId: dashboard.id,
        dashboardSectionId: sectionId(link.sectionId),
        favorite: false,
        labelOverride: null,
        styleOverrides: {},
        createdAt: link.createdAt,
        position: link.position,
        link,
        personal: false,
        available: true,
      })),
  ];
  for (const item of all) {
    const preference = state.items[item.id];
    if (!item.inclusionId && preference) {
      item.favorite = preference.favorite || false;
      item.labelOverride = preference.labelOverride || null;
      item.styleOverrides = preference.styleOverrides || {};
    }
  }
  const groups = sections
    .filter((s) => !state.categories[s.id]?.targetId)
    .map((s) => ({ ...s, name: state.categories[s.id]?.name || s.name }));
  const known = new Set(all.map((i) => i.id));
  const placed = new Set<string>();
  const order = state.order
    .filter((s) => groups.some((g) => g.id === s.id))
    .map((s) => ({
      id: s.id,
      itemIds: s.itemIds.filter((itemId) => {
        if (!known.has(itemId) || placed.has(itemId)) return false;
        placed.add(itemId);
        return true;
      }),
    }));
  for (const group of groups) {
    let entry = order.find((s) => s.id === group.id);
    if (!entry) {
      entry = { id: group.id, itemIds: [] };
      order.push(entry);
    }
    for (const item of all.filter(
      (i) => i.dashboardSectionId === group.id && !placed.has(i.id),
    )) {
      entry.itemIds.push(item.id);
      placed.add(item.id);
    }
  }
  for (const entry of order)
    for (const itemId of entry.itemIds) {
      const item = all.find((i) => i.id === itemId)!;
      item.dashboardSectionId = entry.id;
    }
  return {
    ...dashboard,
    sections: order.map((entry) => groups.find((g) => g.id === entry.id)!),
    items: all.filter((i) => i.available && !state.items[i.id]?.hidden),
    order,
  };
}
