import type { Request } from "express";
import type { Tx } from "./config.js";
import { getDashboard, orgId } from "./domain.js";
import { homeState, sharedDefaultCategory } from "./home-state.js";

export async function homeSnapshot(req: Request, tx: Tx) {
  const dashboard = await getDashboard(req, tx);
  const state = homeState.parse(dashboard.homeOverrides);
  const shared = await sharedDefaultCategory(tx, req, dashboard);
  const canonicalCategory = (id: string) =>
    shared && (id === shared.sourceId || id === shared.sourceSectionId)
      ? shared.targetId
      : id;
  const categoryId = (id: string) =>
    canonicalCategory(
      Object.entries(state.categories).find(
        ([, value]) => value.sectionId === id,
      )?.[0] || id,
    );
  const sectionId = (id: string) =>
    canonicalCategory(state.categories[id]?.targetId || id);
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
  const sectionsById = new Map<string, (typeof dashboard.sections)[number]>();
  for (const section of dashboard.sections) {
    const id = categoryId(section.id);
    if (!sectionsById.has(id) || section.isDefault)
      sectionsById.set(id, { ...section, id });
  }
  const sections = [...sectionsById.values()];
  for (const link of projected) {
    if (
      !inclusions.some((i) => i.catalogLinkId === link.id) &&
      !sections.some((s) => s.id === sectionId(link.sectionId)) &&
      !state.categories[link.sectionId]?.targetId
    )
      sections.push({
        ...dashboard.sections[0],
        id: sectionId(link.sectionId),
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
  const order: { id: string; itemIds: string[] }[] = [];
  for (const section of state.order) {
    const id = sectionId(categoryId(section.id));
    if (!groups.some((group) => group.id === id)) continue;
    let entry = order.find((group) => group.id === id);
    if (!entry) {
      entry = { id, itemIds: [] };
      order.push(entry);
    }
    entry.itemIds.push(
      ...section.itemIds.filter((itemId) => {
        if (!known.has(itemId) || placed.has(itemId)) return false;
        placed.add(itemId);
        return true;
      }),
    );
  }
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
