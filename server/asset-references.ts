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
  const [projected] = await tx.$queryRaw<{ count: bigint }[]>`
    SELECT COUNT(*) AS "count"
    FROM "Dashboard" d
    JOIN "Membership" m ON m.id = d."membershipId"
    WHERE m."organizationId" = ${organizationId}::uuid
      AND jsonb_path_exists(
        d."homeOverrides",
        '$.items.*.styleOverrides.icon ? (@ == $icon)'::jsonpath,
        jsonb_build_object('icon', ${`asset:${assetId}`}::text)
      )
  `;
  return (
    Number(projected.count) +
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
      where: {
        organizationId,
        OR: [
          { icon: `asset:${assetId}` },
          { style: { path: ["icon"], equals: `asset:${assetId}` } },
        ],
      },
    })) +
    (await tx.personalLink.count({
      where: {
        owner: { organizationId },
        OR: [
          { icon: `asset:${assetId}` },
          { style: { path: ["icon"], equals: `asset:${assetId}` } },
        ],
      },
    })) +
    (await tx.dashboardItem.count({
      where: {
        dashboard: { membership: { organizationId } },
        styleOverrides: { path: ["icon"], equals: `asset:${assetId}` },
      },
    }))
  );
}
