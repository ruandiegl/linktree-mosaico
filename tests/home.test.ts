import { afterAll, expect, test } from "vitest";
import { app } from "../server/app.js";
import { db } from "../server/config.js";
import { HttpClient } from "./http.js";
import { readFileSync } from "node:fs";
import sharp from "sharp";

afterAll(async () => {
  await db.$disconnect();
});
const accounts = JSON.parse(readFileSync(".local/access.json", "utf8"));

test("editor gerencia o cabeçalho público e as redes sociais sem publicar configurações privadas", async () => {
  const editor = new HttpClient(app);
  await editor.login(accounts[2]);
  const current = await editor.call("get", "/admin/home");
  expect(current.status).toBe(200);
  const socialLinks = [
    {
      name: "Instagram",
      url: "https://example.com/canal-publico",
      icon: "Instagram",
    },
  ];
  const saved = await editor.call("patch", "/admin/home", {
    version: current.body.version,
    name: "Mosaico & Co.",
    description: "Nossa página pública de teste.",
    socialLinks,
  });
  expect(saved.status).toBe(200);
  const visitor = new HttpClient(app);
  const published = await visitor.call("get", "/public/home");
  expect(published.body.brand.description).toBe(
    "Nossa página pública de teste.",
  );
  expect(published.body.brand.socialLinks).toEqual(socialLinks);
  expect(published.body.brand).not.toHaveProperty("allowedInternalTargets");
  expect(published.body.brand).not.toHaveProperty("supportContact");
  const created = await editor.call("post", "/admin/catalog/links", {
    title: "Link publicado pela edição",
    url: "https://example.com/editor",
    icon: "brand:instagram",
    visibility: "PUBLIC",
    showOnHomepage: true,
  });
  expect(created.status).toBe(201);
  const pageLinks = await editor.call(
    "get",
    "/admin/catalog/links?homepage=true",
  );
  expect(pageLinks.status).toBe(200);
  expect(pageLinks.body.data).toEqual(
    expect.arrayContaining([expect.objectContaining({ id: created.body.id })]),
  );
  expect(
    pageLinks.body.data.every(
      (link: { showOnHomepage: boolean }) => link.showOnHomepage,
    ),
  ).toBe(true);
  expect((await visitor.call("get", "/public/home")).body.links).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: created.body.id, icon: "brand:instagram" }),
    ]),
  );
  expect(
    (
      await editor.call(
        "post",
        `/admin/catalog/links/${created.body.id}/archive`,
        { version: created.body.version },
      )
    ).status,
  ).toBe(200);
  const cleared = await editor.call("patch", "/admin/home", {
    version: saved.body.version,
    description: "",
  });
  expect(cleared.status).toBe(200);
  expect(
    (await visitor.call("get", "/public/home")).body.brand.description,
  ).toBe("");
  expect(
    (
      await editor.call("patch", "/admin/home", {
        version: cleared.body.version,
        name: current.body.name,
        description: current.body.description,
        socialLinks: current.body.socialLinks,
      })
    ).status,
  ).toBe(200);
});

test("administração pública exige editor da implantação sem conceder acesso técnico ou a membros", async () => {
  const visitor = new HttpClient(app);
  expect((await visitor.call("get", "/admin/home")).status).toBe(401);
  expect(
    (await visitor.call("patch", "/admin/home", { version: 1 })).status,
  ).toBe(401);
  const member = new HttpClient(app);
  await member.login(accounts[1]);
  expect((await member.call("get", "/admin/home")).status).toBe(403);
  expect(
    (await member.call("patch", "/admin/home", { version: 1 })).status,
  ).toBe(403);
  const technical = new HttpClient(app);
  await technical.login(accounts[0], "PLATFORM");
  expect(
    (await technical.call("patch", "/admin/home", { version: 1 })).status,
  ).toBe(403);
  const foreign = new HttpClient(app);
  const fixture = JSON.parse(
    readFileSync(process.env.TEST_FIXTURE_FILE!, "utf8"),
  );
  await foreign.login(fixture.foreign);
  expect((await foreign.call("get", "/admin/home")).status).toBe(403);
  expect(
    (
      await foreign.call("patch", "/admin/home", {
        version: 1,
        description: "Outra empresa",
      })
    ).status,
  ).toBe(403);
  const editor = new HttpClient(app);
  await editor.login(accounts[2]);
  expect((await editor.call("get", "/platform/users")).status).toBe(403);
  expect((await editor.call("get", "/admin/members")).status).toBe(403);
});

test("redes públicas validam destinos, preservam versões e não expõem imagens pessoais como logo", async () => {
  const editor = new HttpClient(app);
  await editor.login(accounts[2]);
  const initial = (await editor.call("get", "/admin/home")).body;
  for (const url of [
    "javascript:alert(1)",
    "http://example.com",
    "https://127.0.0.1/",
    "https://user:password@example.com/",
  ]) {
    expect(
      (
        await editor.call("patch", "/admin/home", {
          version: initial.version,
          socialLinks: [{ name: "Inválido", url, icon: "Globe" }],
        })
      ).status,
    ).toBe(400);
  }
  const image = await sharp({
    create: { width: 8, height: 8, channels: 3, background: "#f25017" },
  })
    .png()
    .toBuffer();
  const personal = await editor.upload(image, "PERSONAL_ICON");
  expect(personal.status).toBe(201);
  expect(
    (
      await editor.call("patch", "/admin/home", {
        version: initial.version,
        logoAssetId: personal.body.id,
        logoPublic: true,
      })
    ).status,
  ).toBe(404);
  const logo = await editor.upload(image, "CORPORATE_LOGO");
  expect(logo.status).toBe(201);
  const saved = await editor.call("patch", "/admin/home", {
    version: initial.version,
    logoAssetId: logo.body.id,
    logoPublic: true,
    socialLinks: [],
  });
  expect(saved.status).toBe(200);
  const visitor = new HttpClient(app);
  const home = (await visitor.call("get", "/public/home")).body;
  expect(home.brand.socialLinks).toEqual([]);
  expect(home.brand.logoUrl).toBe(`/api/v1/public/assets/${logo.body.id}`);
  expect(
    (await visitor.call("get", home.brand.logoUrl.replace("/api/v1", "")))
      .status,
  ).toBe(200);
  expect(
    (
      await editor.call("patch", "/admin/home", {
        version: initial.version,
        description: "Versão antiga",
      })
    ).status,
  ).toBe(409);
  expect(
    (
      await editor.call("patch", "/admin/home", {
        version: saved.body.version,
        logoAssetId: initial.logoAssetId,
        logoPublic: initial.logoPublic,
        socialLinks: initial.socialLinks,
      })
    ).status,
  ).toBe(200);
  expect(
    (await visitor.call("get", `/public/assets/${logo.body.id}`)).status,
  ).toBe(404);
});

test("a identidade aceita laranja oficial com texto legível nos botões", async () => {
  const owner = new HttpClient(app);
  await owner.login(accounts[0]);
  const profile = await owner.call("get", "/auth/me");
  const response = await owner.call("patch", "/organization", {
    version: profile.body.organization.version,
    theme: { accent: "#F25017" },
  });
  expect(response.status).toBe(200);
});

test("visitante abre a página da Mosaico sem receber o catálogo privado", async () => {
  const visitor = new HttpClient(app);
  const response = await visitor.call("get", "/public/home");
  expect(response.status).toBe(200);
  expect(response.body.brand.logoUrl).toBe("/brand/mosaico-logo.svg");
  expect(response.body.links).toEqual([]);
  expect(response.body).not.toHaveProperty("members");
  expect(response.body).not.toHaveProperty("allowedInternalTargets");
  expect((await visitor.call("get", "/catalog/links")).status).toBe(401);
});

test("publicação exibe somente links selecionados e públicos, enquanto o interno exige a conta", async () => {
  const owner = new HttpClient(app);
  await owner.login(accounts[0]);
  const published = (
    await owner.call("post", "/admin/catalog/links", {
      title: "Canal público de teste",
      url: "https://example.com/publico",
      visibility: "PUBLIC",
      showOnHomepage: true,
      featured: true,
      style: { background: "#114b5f", color: "#ffffff", radius: "round" },
    })
  ).body;
  const internal = (
    await owner.call("post", "/admin/catalog/links", {
      title: "Canal interno de teste",
      url: "https://example.com/interno",
      visibility: "PRIVATE",
      showOnHomepage: true,
    })
  ).body;
  const visitor = new HttpClient(app);
  const response = await visitor.call("get", "/public/home");
  expect(response.body.links.map((link: { id: string }) => link.id)).toContain(
    published.id,
  );
  expect(
    response.body.links.map((link: { id: string }) => link.id),
  ).not.toContain(internal.id);
  const link = response.body.links.find(
    (link: { id: string }) => link.id === published.id,
  );
  expect(link.style).toEqual({
    background: "#114b5f",
    color: "#ffffff",
    radius: "round",
  });
  expect(Object.keys(link).sort()).toEqual([
    "createdAt",
    "description",
    "featured",
    "icon",
    "id",
    "style",
    "title",
    "url",
  ]);
  expect((await visitor.call("get", "/organization/home")).status).toBe(401);
  const privateHome = await owner.call("get", "/organization/home");
  expect(privateHome.status).toBe(200);
  expect(
    privateHome.body.links.map((link: { id: string }) => link.id),
  ).toContain(internal.id);
});

test("despublicar ou arquivar remove o link da página pública imediatamente", async () => {
  const owner = new HttpClient(app);
  await owner.login(accounts[0]);
  const visitor = new HttpClient(app);
  const create = await owner.call("post", "/admin/catalog/links", {
    title: "Publicação temporária",
    url: "https://example.com/temporario",
    visibility: "PUBLIC",
    showOnHomepage: true,
  });
  expect(create.status).toBe(201);
  const link = create.body;
  const hidden = await owner.call("patch", `/admin/catalog/links/${link.id}`, {
    ...link,
    showOnHomepage: false,
  });
  expect(hidden.status).toBe(200);
  expect(
    (await visitor.call("get", "/public/home")).body.links.map(
      (l: { id: string }) => l.id,
    ),
  ).not.toContain(link.id);
  const published = await owner.call(
    "patch",
    `/admin/catalog/links/${link.id}`,
    { ...hidden.body, showOnHomepage: true },
  );
  expect(published.status).toBe(200);
  expect(
    (
      await owner.call("post", `/admin/catalog/links/${link.id}/archive`, {
        version: published.body.version,
      })
    ).status,
  ).toBe(200);
  expect(
    (await visitor.call("get", "/public/home")).body.links.map(
      (l: { id: string }) => l.id,
    ),
  ).not.toContain(link.id);
  const member = new HttpClient(app);
  await member.login(accounts[1]);
  expect(
    (
      await member.call("post", "/admin/catalog/links", {
        title: "Sem permissão",
        url: "https://example.com",
        visibility: "PUBLIC",
        showOnHomepage: true,
      })
    ).status,
  ).toBe(403);
});

test("somente ícone publicado e logo autorizado têm leitura pública; revogação fecha o acesso", async () => {
  const owner = new HttpClient(app);
  await owner.login(accounts[0]);
  const visitor = new HttpClient(app);
  const image = await sharp({
    create: { width: 8, height: 8, channels: 3, background: "#f25017" },
  })
    .png()
    .toBuffer();
  const personal = (await owner.upload(image, "PERSONAL_ICON")).body;
  const icon = (await owner.upload(image, "CORPORATE_ICON")).body;
  const logo = (await owner.upload(image, "CORPORATE_LOGO")).body;
  for (const asset of [personal, icon, logo])
    expect(
      (await visitor.call("get", `/public/assets/${asset.id}`)).status,
    ).toBe(404);
  const created = await owner.call("post", "/admin/catalog/links", {
    title: "Ícone público",
    url: "https://example.com/icone",
    icon: `asset:${icon.id}`,
    visibility: "PUBLIC",
    showOnHomepage: true,
  });
  expect(created.status).toBe(201);
  expect((await visitor.call("get", `/public/assets/${icon.id}`)).status).toBe(
    200,
  );
  expect((await visitor.call("get", `/assets/${icon.id}`)).status).toBe(401);
  const profile = (await owner.call("get", "/organization")).body;
  const approved = await owner.call("patch", "/organization", {
    version: profile.version,
    theme: { logoAssetId: logo.id, logoPublic: true },
  });
  expect(approved.status).toBe(200);
  expect((await visitor.call("get", "/public/home")).body.brand.logoUrl).toBe(
    `/api/v1/public/assets/${logo.id}`,
  );
  expect((await visitor.call("get", `/public/assets/${logo.id}`)).status).toBe(
    200,
  );
  expect(
    (
      await owner.call("patch", "/organization", {
        version: approved.body.version,
        theme: { logoAssetId: logo.id, logoPublic: false },
      })
    ).status,
  ).toBe(200);
  expect((await visitor.call("get", `/public/assets/${logo.id}`)).status).toBe(
    404,
  );
  expect(
    (
      await owner.call("patch", `/admin/catalog/links/${created.body.id}`, {
        ...created.body,
        visibility: "PRIVATE",
      })
    ).status,
  ).toBe(200);
  expect((await visitor.call("get", `/public/assets/${icon.id}`)).status).toBe(
    404,
  );
  expect(
    (await visitor.call("get", `/public/assets/${personal.id}`)).status,
  ).toBe(404);
});

test("publicação não atravessa organizações, espaços pessoais nem exceções de destinos internos", async () => {
  const owner = new HttpClient(app);
  await owner.login(accounts[0]);
  const visitor = new HttpClient(app);
  const fixture = JSON.parse(
    readFileSync(process.env.TEST_FIXTURE_FILE!, "utf8"),
  );
  const foreign = new HttpClient(app);
  await foreign.login(fixture.foreign);
  const external = await foreign.call("post", "/admin/catalog/links", {
    title: "Página de outra empresa",
    url: "https://example.com/outra-empresa",
    visibility: "PUBLIC",
    showOnHomepage: true,
  });
  expect(external.status).toBe(201);
  const personal = await owner.call("post", "/me/links", {
    title: "Atalho pessoal não publicado",
    url: "https://example.com/so-meu",
    visibility: "PUBLIC",
    showOnHomepage: true,
  });
  expect(personal.status).toBe(201);
  const publicIds = (await visitor.call("get", "/public/home")).body.links.map(
    (link: { id: string }) => link.id,
  );
  expect(publicIds).not.toContain(external.body.id);
  expect(publicIds).not.toContain(personal.body.id);
  expect(
    (await foreign.call("get", "/organization/home")).body.links.map(
      (link: { id: string }) => link.id,
    ),
  ).toContain(external.body.id);
  const organization = (await owner.call("get", "/organization")).body;
  expect(
    (
      await owner.call("patch", "/organization", {
        version: organization.version,
        allowedInternalTargets: ["http://intranet.local"],
      })
    ).status,
  ).toBe(200);
  const privateLink = await owner.call("post", "/admin/catalog/links", {
    title: "Intranet restrita",
    url: "http://intranet.local",
    visibility: "PRIVATE",
    showOnHomepage: true,
  });
  expect(privateLink.status).toBe(201);
  expect(
    (
      await owner.call("patch", `/admin/catalog/links/${privateLink.body.id}`, {
        ...privateLink.body,
        visibility: "PUBLIC",
      })
    ).status,
  ).toBe(400);
  const platform = new HttpClient(app);
  await platform.login(accounts[0], "PLATFORM");
  expect((await platform.call("get", "/organization/home")).status).toBe(403);
});
