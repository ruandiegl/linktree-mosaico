import { readFileSync } from "node:fs";
import { afterAll, expect, test } from "vitest";
import { app } from "../server/app.js";
import { db } from "../server/config.js";
import { HttpClient } from "./http.js";
import sharp from "sharp";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const accounts = JSON.parse(readFileSync(".local/access.json", "utf8"));
afterAll(async () => {
  await db.$disconnect();
});

test("ícone personalizado de um link projetado continua protegido contra retenção e exclusão", async () => {
  const owner = new HttpClient(app);
  const user = new HttpClient(app);
  await owner.login(accounts[0]);
  await user.login(accounts[1]);
  const link = (
    await owner.call("post", "/admin/catalog/links", {
      title: "Ícone de link projetado",
      url: "https://example.com/icone-projetado",
      showOnHomepage: true,
    })
  ).body;
  const image = await sharp({
    create: { width: 2, height: 2, channels: 3, background: "#F25017" },
  })
    .png()
    .toBuffer();
  const uploaded = await user.upload(image, "PERSONAL_ICON");
  expect(uploaded.status).toBe(201);
  const assetId = uploaded.body.id;
  let home = (await user.call("get", "/me/home")).body;
  expect(
    (
      await user.call("patch", `/me/home/items/${link.id}`, {
        version: home.version,
        styleOverrides: { icon: `asset:${assetId}` },
      })
    ).status,
  ).toBe(200);
  expect(
    (await user.call("get", "/me/dashboard")).body.items.some(
      (item: { catalogLinkId?: string }) => item.catalogLinkId === link.id,
    ),
  ).toBe(false);
  // Aging the fixture lets the real worker exercise the documented retention path.
  await db.asset.update({
    where: { id: assetId },
    data: { createdAt: new Date(Date.now() - 2 * 86400000) },
  });
  await promisify(execFile)(
    process.execPath,
    ["node_modules/tsx/dist/cli.mjs", "server/worker.ts", "--once"],
    { env: { ...process.env, MAIL_MODE: "preview" } },
  );
  expect((await user.call("get", `/assets/${assetId}`)).status).toBe(200);
  expect((await user.call("delete", `/assets/${assetId}`)).status).toBe(409);
  home = (await user.call("get", "/me/home")).body;
  expect(
    (
      await user.call("patch", `/me/home/items/${link.id}`, {
        version: home.version,
        styleOverrides: { icon: null },
      })
    ).status,
  ).toBe(200);
  expect((await user.call("delete", `/assets/${assetId}`)).status).toBe(200);
});

test("restaurar padrões inclui preferências projetadas sem apagar favoritos", async () => {
  const owner = new HttpClient(app);
  const user = new HttpClient(app);
  await owner.login(accounts[0]);
  await user.login(accounts[1]);
  const link = (
    await owner.call("post", "/admin/catalog/links", {
      title: "Restaurar projetado",
      url: "https://example.com/reset-projetado",
      showOnHomepage: true,
    })
  ).body;
  let home = (await user.call("get", "/me/home")).body;
  expect(
    (
      await user.call("patch", `/me/home/items/${link.id}`, {
        version: home.version,
        favorite: true,
        labelOverride: "Meu apelido",
        styleOverrides: { background: "#F25017", color: "#111116" },
      })
    ).status,
  ).toBe(200);
  home = (await user.call("get", "/me/home")).body;
  expect(
    (
      await user.call("post", "/me/dashboard/reset", {
        version: home.version,
        scope: "STYLE",
      })
    ).status,
  ).toBe(200);
  home = (await user.call("get", "/me/home")).body;
  const item = home.items.find((i: { id: string }) => i.id === link.id);
  expect(item.favorite).toBe(true);
  expect(item.labelOverride).toBeNull();
  expect(item.styleOverrides).toEqual({});
  expect(
    (
      await user.call("post", "/me/dashboard/reset", {
        version: home.version,
        scope: "ORDER",
      })
    ).status,
  ).toBe(200);
  home = (await user.call("get", "/me/home")).body;
  expect(home.sections.map((s: { name: string }) => s.name)).toEqual(
    [...home.sections]
      .map((s: { name: string }) => s.name)
      .sort((a: string, b: string) => a.localeCompare(b, "pt-BR")),
  );
  expect(
    (
      await user.call("post", "/me/dashboard/reset", {
        version: home.version,
        scope: "ALL",
      })
    ).status,
  ).toBe(200);
  home = (await user.call("get", "/me/home")).body;
  expect(home.sections).toHaveLength(1);
  expect(
    home.items.every(
      (i: { dashboardSectionId: string }) =>
        i.dashboardSectionId === home.sections[0].id,
    ),
  ).toBe(true);
  expect(
    home.items.find((i: { id: string }) => i.id === link.id).favorite,
  ).toBe(true);
});

test("reordenar enquanto um link está arquivado preserva sua posição ao restaurar", async () => {
  const owner = new HttpClient(app);
  const user = new HttpClient(app);
  await owner.login(accounts[0]);
  await user.login(accounts[1]);
  const section = (
    await owner.call("post", "/admin/catalog/sections", {
      name: "Histórico da ordem",
    })
  ).body;
  const links: { id: string; version: number }[] = [];
  for (const name of [
    "Primeiro histórico",
    "Segundo histórico",
    "Terceiro histórico",
  ])
    links.push(
      (
        await owner.call("post", "/admin/catalog/links", {
          title: name,
          url: "https://example.com/historico",
          showOnHomepage: true,
          sectionId: section.id,
        })
      ).body,
    );
  let home = (await user.call("get", "/me/home")).body;
  expect(
    (
      await user.call("put", "/me/home/order", {
        version: home.version,
        sections: home.order,
      })
    ).status,
  ).toBe(200);
  expect(
    (
      await owner.call("post", `/admin/catalog/links/${links[1].id}/archive`, {
        version: links[1].version,
      })
    ).status,
  ).toBe(200);
  home = (await user.call("get", "/me/home")).body;
  const next = home.order.map((s: { id: string; itemIds: string[] }) =>
    s.id === section.id ? { ...s, itemIds: [links[2].id, links[0].id] } : s,
  );
  expect(
    (
      await user.call("put", "/me/home/order", {
        version: home.version,
        sections: next,
      })
    ).status,
  ).toBe(200);
  const archived = (
    await owner.call(
      "get",
      "/admin/catalog/links?status=archived&q=Segundo%20hist%C3%B3rico",
    )
  ).body.data.find((i: { id: string }) => i.id === links[1].id);
  expect(
    (
      await owner.call("post", `/admin/catalog/links/${links[1].id}/restore`, {
        version: archived.version,
      })
    ).status,
  ).toBe(200);
  home = (await user.call("get", "/me/home")).body;
  expect(
    home.order.find((s: { id: string }) => s.id === section.id).itemIds,
  ).toEqual([links[2].id, links[1].id, links[0].id]);
});

test("página única combina seleção oficial e inclusões pessoais sem duplicar nem gravar durante a leitura", async () => {
  const owner = new HttpClient(app);
  const user = new HttpClient(app);
  await owner.login(accounts[0]);
  await user.login(accounts[1]);
  const official = (
    await owner.call("post", "/admin/catalog/links", {
      title: "Canal unificado",
      url: "https://example.com/unificado",
      showOnHomepage: true,
    })
  ).body;
  const before = (await user.call("get", "/me/dashboard")).body;
  const personal = (
    await user.call("post", "/me/links", {
      title: "Meu link unificado",
      url: "https://example.com/pessoal",
      addToDashboard: true,
    })
  ).body;
  const home = await user.call("get", "/me/home");
  expect(home.status).toBe(200);
  expect(home.body.items.map((i: { id: string }) => i.id)).toContain(
    official.id,
  );
  expect(home.body.items.map((i: { id: string }) => i.id)).toContain(
    personal.id,
  );
  expect(home.body.version).toBe(before.version + 1);
  expect((await user.call("get", "/me/home")).body.version).toBe(
    home.body.version,
  );
  expect((await user.call("get", "/me/dashboard")).body.items).toHaveLength(
    before.items.length + 1,
  );
  expect((await new HttpClient(app).call("get", "/me/home")).status).toBe(401);
});

test("favoritar e ocultar um link projetado persiste só para a conta e não consome inclusões", async () => {
  const owner = new HttpClient(app);
  const user = new HttpClient(app);
  await owner.login(accounts[0]);
  await user.login(accounts[1]);
  const link = (
    await owner.call("post", "/admin/catalog/links", {
      title: "Preferência privada",
      url: "https://example.com/preferencia",
      showOnHomepage: true,
      visibility: "PUBLIC",
    })
  ).body;
  const before = (await user.call("get", "/me/dashboard")).body;
  let home = (await user.call("get", "/me/home")).body;
  const original = home.items.find((i: { id: string }) => i.id === link.id);
  const saved = await user.call("patch", `/me/home/items/${link.id}`, {
    version: home.version,
    favorite: true,
  });
  expect(saved.status).toBe(200);
  expect(
    (
      await user.call("patch", `/me/home/items/${link.id}`, {
        version: home.version,
        favorite: false,
      })
    ).status,
  ).toBe(409);
  home = (await user.call("get", "/me/home")).body;
  const favorite = home.items.find((i: { id: string }) => i.id === link.id);
  expect(favorite.favorite).toBe(true);
  expect(favorite.dashboardSectionId).toBe(original.dashboardSectionId);
  expect((await user.call("get", "/me/dashboard")).body.items).toHaveLength(
    before.items.length,
  );
  expect(
    (await owner.call("get", "/me/home")).body.items.find(
      (i: { id: string }) => i.id === link.id,
    ).favorite,
  ).toBe(false);
  expect(
    (
      await user.call("delete", `/me/home/items/${link.id}`, {
        version: home.version,
      })
    ).status,
  ).toBe(200);
  expect(
    (await user.call("get", "/me/home")).body.items.some(
      (i: { id: string }) => i.id === link.id,
    ),
  ).toBe(false);
  expect(
    (await new HttpClient(app).call("get", "/public/home")).body.links.some(
      (i: { id: string }) => i.id === link.id,
    ),
  ).toBe(true);
  expect(
    (
      await owner.call("patch", `/admin/catalog/links/${link.id}`, {
        ...link,
        showOnHomepage: false,
      })
    ).status,
  ).toBe(200);
});

test("organizar a lista única preserva a categoria, rejeita ordem parcial e detecta concorrência", async () => {
  const user = new HttpClient(app);
  await user.login(accounts[1]);
  let home = (await user.call("get", "/me/home")).body;
  const category = (
    await user.call("post", "/me/dashboard/sections", {
      version: home.version,
      name: "Minha categoria unificada",
    })
  ).body;
  home = (await user.call("get", "/me/home")).body;
  const item = home.items[0];
  const sections = home.order.map((s: { id: string; itemIds: string[] }) => ({
    id: s.id,
    itemIds: s.itemIds.filter((id) => id !== item.id),
  }));
  sections
    .find((s: { id: string }) => s.id === category.id)
    .itemIds.push(item.id);
  expect(
    (
      await user.call("put", "/me/home/order", {
        version: home.version,
        sections,
      })
    ).status,
  ).toBe(200);
  expect(
    (
      await user.call("put", "/me/home/order", {
        version: home.version,
        sections,
      })
    ).status,
  ).toBe(409);
  const after = (await user.call("get", "/me/home")).body;
  expect(
    after.items.find((i: { id: string }) => i.id === item.id)
      .dashboardSectionId,
  ).toBe(category.id);
  expect(
    (
      await user.call("put", "/me/home/order", {
        version: after.version,
        sections: sections.slice(1),
      })
    ).status,
  ).toBe(400);
  expect((await user.call("get", "/me/home")).body.version).toBe(after.version);
});

test("links salvos recuperam um atalho oculto sem cópias e sem acesso de outra conta", async () => {
  const user = new HttpClient(app);
  const other = new HttpClient(app);
  await user.login(accounts[1]);
  await other.login(accounts[0]);
  const link = (
    await user.call("post", "/me/links", {
      title: "Recuperar atalho",
      url: "https://example.com/recuperar",
      addToDashboard: true,
    })
  ).body;
  let home = (await user.call("get", "/me/home")).body;
  await user.call("delete", `/me/home/items/${link.id}`, {
    version: home.version,
  });
  const saved = await user.call("get", "/me/home/saved");
  expect(saved.status).toBe(200);
  expect(saved.body.some((i: { id: string }) => i.id === link.id)).toBe(true);
  expect(
    (await other.call("get", "/me/home/saved")).body.some(
      (i: { id: string }) => i.id === link.id,
    ),
  ).toBe(false);
  home = (await user.call("get", "/me/home")).body;
  expect(
    (
      await user.call("post", "/me/home/items", {
        version: home.version,
        personalLinkId: link.id,
      })
    ).status,
  ).toBe(201);
  expect(
    (await user.call("get", "/me/home")).body.items.filter(
      (i: { id: string }) => i.id === link.id,
    ),
  ).toHaveLength(1);
  const otherHome = (await other.call("get", "/me/home")).body;
  expect(
    (
      await other.call("post", "/me/home/items", {
        version: otherHome.version,
        personalLinkId: link.id,
      })
    ).status,
  ).toBe(404);
});

test("personalizar e remover categoria oficial mantém catálogo intacto e realoca os próprios links", async () => {
  const owner = new HttpClient(app);
  const user = new HttpClient(app);
  await owner.login(accounts[0]);
  await user.login(accounts[1]);
  const section = (
    await owner.call("post", "/admin/catalog/sections", {
      name: "Categoria oficial unificada",
    })
  ).body;
  const official = (
    await owner.call("post", "/admin/catalog/links", {
      title: "Categoria projetada",
      url: "https://example.com/categoria",
      sectionId: section.id,
      showOnHomepage: true,
    })
  ).body;
  let home = (await user.call("get", "/me/home")).body;
  expect(
    (
      await user.call("patch", `/me/home/items/${official.id}`, {
        version: home.version,
        styleOverrides: { background: "#ffffff", color: "#ffffff" },
      })
    ).status,
  ).toBe(400);
  expect((await user.call("get", "/me/home")).body.version).toBe(home.version);
  expect(
    (
      await user.call("patch", `/me/home/sections/${section.id}`, {
        version: home.version,
        name: "Minha categoria personalizada",
      })
    ).status,
  ).toBe(200);
  const personal = await user.call("post", "/me/links", {
    title: "Pessoal na categoria oficial",
    url: "https://example.com/nesta-categoria",
    addToDashboard: true,
    dashboardSectionId: section.id,
  });
  expect(personal.status).toBe(201);
  home = (await user.call("get", "/me/home")).body;
  expect(
    home.items.find((i: { id: string }) => i.id === personal.body.id)
      .dashboardSectionId,
  ).toBe(section.id);
  expect(
    home.sections.find((s: { id: string }) => s.id === section.id).name,
  ).toBe("Minha categoria personalizada");
  const fallback = home.sections.find(
    (s: { isDefault: boolean }) => s.isDefault,
  );
  expect(
    (
      await user.call("delete", `/me/home/sections/${section.id}`, {
        version: home.version,
        targetSectionId: fallback.id,
      })
    ).status,
  ).toBe(200);
  home = (await user.call("get", "/me/home")).body;
  for (const id of [personal.body.id, official.id])
    expect(
      home.items.find((i: { id: string }) => i.id === id).dashboardSectionId,
    ).toBe(fallback.id);
  expect(
    (await owner.call("get", "/catalog/sections")).body.find(
      (s: { id: string }) => s.id === section.id,
    ).name,
  ).toBe("Categoria oficial unificada");
});

test("projeção e preferências isolam organizações e rejeitam o contexto técnico", async () => {
  const fixture = JSON.parse(
    readFileSync(process.env.TEST_FIXTURE_FILE!, "utf8"),
  );
  const foreign = new HttpClient(app);
  await foreign.login(fixture.foreign);
  const user = new HttpClient(app);
  await user.login(accounts[1]);
  const external = (
    await foreign.call("post", "/admin/catalog/links", {
      title: "Canal de outra organização",
      url: "https://example.com/externo-unificado",
      showOnHomepage: true,
    })
  ).body;
  const home = (await user.call("get", "/me/home")).body;
  expect(home.items.some((i: { id: string }) => i.id === external.id)).toBe(
    false,
  );
  expect(
    (
      await user.call("patch", `/me/home/items/${external.id}`, {
        version: home.version,
        favorite: true,
      })
    ).status,
  ).toBe(404);
  expect(
    (
      await user.call("post", "/me/home/items", {
        version: home.version,
        catalogLinkId: external.id,
      })
    ).status,
  ).toBe(404);
  const technical = new HttpClient(app);
  await technical.login(accounts[0], "PLATFORM");
  expect((await technical.call("get", "/me/home")).status).toBe(403);
  expect((await technical.call("get", "/me/home/saved")).status).toBe(403);
});

test("catálogo projetado continua favoritando quando as 500 inclusões estão ocupadas", async () => {
  const fixture = JSON.parse(
    readFileSync(process.env.TEST_FIXTURE_FILE!, "utf8"),
  );
  const user = new HttpClient(app);
  await user.login(fixture.foreign);
  const original = (await user.call("get", "/me/dashboard")).body;
  for (
    let index = original.order.flatMap(
      (s: { itemIds: string[] }) => s.itemIds,
    ).length;
    index < 500;
    index++
  ) {
    const created = await user.call("post", "/me/links", {
      title: `Capacidade ${index}`,
      url: `https://example.com/capacidade/${index}`,
      addToDashboard: true,
    });
    expect(created.status).toBe(201);
  }
  const link = (
    await user.call("post", "/admin/catalog/links", {
      title: "Favorito sem inclusão",
      url: "https://example.com/sem-inclusao",
      showOnHomepage: true,
    })
  ).body;
  let home = (await user.call("get", "/me/home")).body;
  expect(
    (
      await user.call("patch", `/me/home/items/${link.id}`, {
        version: home.version,
        favorite: true,
      })
    ).status,
  ).toBe(200);
  home = (await user.call("get", "/me/home")).body;
  expect(
    home.items.find((i: { id: string }) => i.id === link.id).favorite,
  ).toBe(true);
  expect((await user.call("get", "/me/dashboard")).body.items).toHaveLength(
    500,
  );
}, 60000);
