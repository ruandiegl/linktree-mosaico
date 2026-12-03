import { readFileSync } from "node:fs";
import { afterAll, expect, test } from "vitest";
import { app } from "../server/app.js";
import { db } from "../server/config.js";
import { HttpClient } from "./http.js";

const accounts = JSON.parse(readFileSync(".local/access.json", "utf8"));
afterAll(() => db.$disconnect());

test("Geral reúne links oficiais e pessoais numa única categoria sem criar outra categoria salva", async () => {
  const owner = new HttpClient(app);
  const user = new HttpClient(app);
  await owner.login(accounts[0]);
  await user.login(accounts[2]);
  const original = (await user.call("get", "/me/dashboard")).body;
  const fallback = original.sections.find(
    (s: { isDefault: boolean }) => s.isDefault,
  );
  const official = (
    await owner.call("post", "/admin/catalog/links", {
      title: "Oficial na categoria geral",
      url: "https://example.com/geral-oficial",
      showOnHomepage: true,
    })
  ).body;
  const personal = (
    await user.call("post", "/me/links", {
      title: "Pessoal na categoria geral",
      url: "https://example.com/geral-pessoal",
      addToDashboard: true,
    })
  ).body;
  const home = await user.call("get", "/me/home");
  expect(home.status).toBe(200);
  expect(
    home.body.sections.filter((s: { name: string }) => s.name === "Geral"),
  ).toHaveLength(1);
  for (const id of [official.id, personal.id]) {
    expect(
      home.body.items.find((item: { id: string }) => item.id === id)
        .dashboardSectionId,
    ).toBe(fallback.id);
    expect(
      home.body.order.find((s: { id: string }) => s.id === fallback.id).itemIds,
    ).toContain(id);
  }
  expect((await user.call("get", "/me/dashboard")).body.sections).toHaveLength(
    original.sections.length,
  );
  const company = (await owner.call("get", "/catalog/sections")).body.find(
    (s: { isDefault: boolean }) => s.isDefault,
  );
  const legacy = await user.call("post", "/me/links", {
    title: "Referência antiga de Geral",
    url: "https://example.com/geral-legado",
    addToDashboard: true,
    dashboardSectionId: company.id,
  });
  expect(legacy.status).toBe(201);
  let refreshed = (await user.call("get", "/me/home")).body;
  expect(
    refreshed.items.find((i: { id: string }) => i.id === legacy.body.id)
      .dashboardSectionId,
  ).toBe(fallback.id);
  expect((await user.call("get", "/me/dashboard")).body.sections).toHaveLength(
    original.sections.length,
  );
  expect(
    (
      await user.call("patch", `/me/home/sections/${fallback.id}`, {
        version: refreshed.version,
        name: "Todos os meus links",
      })
    ).status,
  ).toBe(200);
  refreshed = (await user.call("get", "/me/home")).body;
  expect(
    refreshed.sections.some((s: { id: string }) => s.id === company.id),
  ).toBe(false);
  expect(
    refreshed.items.find((i: { id: string }) => i.id === official.id)
      .dashboardSectionId,
  ).toBe(fallback.id);
  expect(
    (
      await user.call("patch", `/me/home/sections/${fallback.id}`, {
        version: refreshed.version,
        name: fallback.name,
      })
    ).status,
  ).toBe(200);
});
