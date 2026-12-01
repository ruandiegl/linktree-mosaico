import { afterAll, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { app } from "../server/app.js";
import { db } from "../server/config.js";
import { HttpClient } from "./http.js";

test.each(["Instagram", "Youtube", "Linkedin"])(
  "seletor permite salvar o ícone %s em links pessoais e oficiais",
  async (icon) => {
    const editor = new HttpClient(app);
    await editor.login(accounts[2]);
    for (const path of ["/me/links", "/admin/catalog/links"]) {
      const created = await editor.call("post", path, {
        title: `Canal ${icon}`,
        url: `https://example.com/icon-${icon.toLowerCase()}`,
        icon,
      });
      expect(created.status).toBe(201);
      expect(created.body.icon).toBe(icon);
      expect(
        (
          await editor.call("post", `${path}/${created.body.id}/archive`, {
            version: created.body.version,
          })
        ).status,
      ).toBe(200);
    }
  },
);
const accounts = JSON.parse(readFileSync(".local/access.json", "utf8"));
afterAll(() => db.$disconnect());
test("edição de conteúdo não altera links oficiais nem deixa uma gravação parcial em erro", async () => {
  const member = new HttpClient(app);
  await member.login(accounts[1]);
  const created = await member.call("post", "/me/links", {
    title: "Preservar conteúdo",
    url: "https://example.com/preservar",
    addToDashboard: true,
  });
  const panel = (await member.call("get", "/me/dashboard")).body;
  const personal = panel.items.find(
    (item: { personalLinkId: string }) =>
      item.personalLinkId === created.body.id,
  );
  const invalid = await member.call(
    "patch",
    `/me/dashboard/items/${personal.id}`,
    {
      version: panel.version,
      personalLink: {
        version: created.body.version,
        title: "Não salvar",
        url: "https://example.com/invalido",
      },
      styleOverrides: { background: "#ffffff", color: "#ffffff" },
    },
  );
  expect(invalid.status).toBe(400);
  const unchanged = (await member.call("get", "/me/dashboard")).body;
  expect(unchanged.version).toBe(panel.version);
  expect(
    unchanged.items.find((row: { id: string }) => row.id === personal.id).link
      .title,
  ).toBe("Preservar conteúdo");
  const official = panel.items.find(
    (item: { catalogLinkId?: string }) => !!item.catalogLinkId,
  );
  expect(
    (
      await member.call("patch", `/me/dashboard/items/${official.id}`, {
        version: panel.version,
        personalLink: {
          version: official.link.version,
          title: "Não alterar empresa",
          url: "https://example.com/nao",
        },
      })
    ).status,
  ).toBe(403);
});
test("editar um atalho pessoal atualiza conteúdo e preferências antigos em uma única versão", async () => {
  const member = new HttpClient(app);
  await member.login(accounts[1]);
  const created = await member.call("post", "/me/links", {
    title: "Nome antigo",
    url: "https://example.com/antigo",
    addToDashboard: true,
  });
  let panel = (await member.call("get", "/me/dashboard")).body;
  const item = panel.items.find(
    (row: { personalLinkId: string }) => row.personalLinkId === created.body.id,
  );
  expect(
    (
      await member.call("patch", `/me/dashboard/items/${item.id}`, {
        version: panel.version,
        labelOverride: "Apelido antigo",
        styleOverrides: { background: "#ffffff", color: "#111116" },
      })
    ).status,
  ).toBe(200);
  panel = (await member.call("get", "/me/dashboard")).body;
  const saved = await member.call("patch", `/me/dashboard/items/${item.id}`, {
    version: panel.version,
    labelOverride: null,
    styleOverrides: { background: "#F25017", color: "#111116" },
    personalLink: {
      version: created.body.version,
      title: "Nome atualizado",
      description: "Descrição atualizada",
      url: "https://example.com/novo",
      icon: "Globe",
      style: { background: "#F25017", color: "#111116" },
    },
  });
  expect(saved.status).toBe(200);
  const updated = (await member.call("get", "/me/dashboard")).body.items.find(
    (row: { id: string }) => row.id === item.id,
  );
  expect(updated.link.title).toBe("Nome atualizado");
  expect(updated.labelOverride).toBeNull();
  expect(updated.link.url).toBe("https://example.com/novo");
  expect(updated.styleOverrides.background).toBe("#F25017");
  const stale = await member.call("patch", `/me/dashboard/items/${item.id}`, {
    version: panel.version,
    personalLink: {
      version: created.body.version,
      title: "Obsoleto",
      url: "https://example.com/obsoleto",
    },
  });
  expect(stale.status).toBe(409);
  expect(
    (await member.call("get", "/me/dashboard")).body.items.find(
      (row: { id: string }) => row.id === item.id,
    ).link.title,
  ).toBe("Nome atualizado");
});
test("uma inclusão informa quando entrou no espaço para ordenar os últimos adicionados", async () => {
  const member = new HttpClient(app);
  await member.login(accounts[1]);
  const before = Date.now();
  const created = await member.call("post", "/me/links", {
    title: "Novo atalho",
    description: "Criado agora",
    url: "https://example.com/recente",
    addToDashboard: true,
  });
  expect(created.status).toBe(201);
  const dashboard = (await member.call("get", "/me/dashboard")).body;
  const item = dashboard.items.find(
    (item: { personalLinkId: string }) =>
      item.personalLinkId === created.body.id,
  );
  expect(item.createdAt).toEqual(expect.any(String));
  expect(Date.parse(item.createdAt)).toBeGreaterThanOrEqual(before);
  expect(Date.parse(item.createdAt)).toBeLessThanOrEqual(Date.now());
});
test("link pessoal aceita um ícone de marca da biblioteca e conserva categoria e cor", async () => {
  const member = new HttpClient(app);
  await member.login(accounts[1]);
  const panel = (await member.call("get", "/me/dashboard")).body;
  const category = await member.call("post", "/me/dashboard/sections", {
    version: panel.version,
    name: "Redes sociais",
  });
  expect(category.status).toBe(201);
  const created = await member.call("post", "/me/links", {
    title: "Instagram",
    description: "Nossas novidades",
    url: "https://instagram.com",
    icon: "brand:instagram",
    style: { background: "#F25017", color: "#111116" },
    addToDashboard: true,
    dashboardSectionId: category.body.id,
  });
  expect(created.status).toBe(201);
  const dashboard = (await member.call("get", "/me/dashboard")).body;
  const item = dashboard.items.find(
    (item: { personalLinkId: string }) =>
      item.personalLinkId === created.body.id,
  );
  expect(item.dashboardSectionId).toBe(category.body.id);
  expect(item.link.icon).toBe("brand:instagram");
  expect(item.link.style.background).toBe("#F25017");
  expect(
    (
      await member.call("post", "/me/links", {
        title: "Ícone inválido",
        url: "https://example.com",
        icon: "brand:<script>",
      })
    ).status,
  ).toBe(400);
});
