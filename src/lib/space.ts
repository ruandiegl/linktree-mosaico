import type { Dashboard, Item } from "@/lib/types";
export const normalizeText = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
export type SpaceFilters = {
  search: string;
  category: string;
  favorite: boolean;
  source: "all" | "personal" | "official";
  sort: "manual" | "newest" | "oldest" | "az" | "za";
};
export const emptyFilters: SpaceFilters = {
  search: "",
  category: "all",
  favorite: false,
  source: "all",
  sort: "manual",
};
export function filterSpace(items: Item[], filters: SpaceFilters) {
  const query = normalizeText(filters.search.trim());
  const result = items.filter(
    (item) =>
      (filters.category === "all" ||
        item.dashboardSectionId === filters.category) &&
      (!filters.favorite || item.favorite) &&
      (filters.source === "all" ||
        (filters.source === "personal" ? item.personal : !item.personal)) &&
      (!query ||
        normalizeText(
          [
            item.labelOverride,
            item.link.title,
            item.link.description,
            item.link.url,
          ]
            .filter(Boolean)
            .join(" "),
        ).includes(query)),
  );
  if (filters.sort === "newest" || filters.sort === "oldest")
    result.sort(
      (a, b) =>
        (Date.parse(a.createdAt) - Date.parse(b.createdAt)) *
          (filters.sort === "newest" ? -1 : 1) || a.id.localeCompare(b.id),
    );
  if (filters.sort === "az" || filters.sort === "za")
    result.sort(
      (a, b) =>
        (a.labelOverride || a.link.title).localeCompare(
          b.labelOverride || b.link.title,
          "pt-BR",
        ) * (filters.sort === "az" ? 1 : -1),
    );
  return result;
}
export const copyOrder = (dashboard: Dashboard) =>
  dashboard.order.map((section) => ({
    ...section,
    itemIds: [...section.itemIds],
  }));
