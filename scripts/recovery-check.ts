import { app } from "../server/app.js";
import { db } from "../server/config.js";
import { HttpClient } from "../tests/http.js";
const client = new HttpClient(app);
try {
  await client.login({
    email: process.env.RECOVERY_EMAIL!,
    password: process.env.RECOVERY_PASSWORD!,
  });
  const catalog = await client.call("get", "/catalog/links");
  const panel = await client.call("get", "/me/dashboard");
  const asset = panel.body.items.find(
    (item: { styleOverrides: { icon?: string } }) =>
      item.styleOverrides.icon?.startsWith("asset:"),
  );
  const image = asset
    ? await client.call("get", `/assets/${asset.styleOverrides.icon.slice(6)}`)
    : null;
  const result = {
    login: true,
    catalog: catalog.status === 200 && catalog.body.total > 0,
    dashboard: panel.status === 200 && panel.body.items.length > 0,
    asset: image?.status === 200,
  };
  console.log(JSON.stringify(result));
  if (Object.values(result).some((value) => !value)) process.exitCode = 1;
} finally {
  await db.$disconnect();
}
