import type { Tx } from "./config.js";
export async function assetReferences(
  tx: Tx,
  organizationId: string,
  assetId: string,
) {
  const themeReferences = [
    { path: ["backgroundAssetId"], equals: assetId },
    { path: ["logoAssetId"], equals: assetId },
  ];
  return (
    (await tx.organization.count({
      where: {
        id: organizationId,
        OR: themeReferences.map((theme) => ({ theme })),
      },
    })) +
    (await tx.dashboard.count({
      where: {
        membership: { organizationId },
        OR: themeReferences.map((themeOverrides) => ({ themeOverrides })),
      },
    })) +
    (await tx.catalogLink.count({
      where: { organizationId, icon: `asset:${assetId}` },
    })) +
    (await tx.personalLink.count({
      where: { owner: { organizationId }, icon: `asset:${assetId}` },
    })) +
    (await tx.dashboardItem.count({
      where: {
        dashboard: { membership: { organizationId } },
        styleOverrides: { path: ["icon"], equals: `asset:${assetId}` },
      },
    }))
  );
}
