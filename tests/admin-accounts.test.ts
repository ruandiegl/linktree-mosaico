import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { afterAll, expect, test } from "vitest";
import { app } from "../server/app.js";
import { db } from "../server/config.js";
import { HttpClient } from "./http.js";

const accounts = JSON.parse(readFileSync(".local/access.json", "utf8"));
async function owner() {
  const client = new HttpClient(app);
  await client.login(accounts[0]);
  return client;
}
async function createPerson(role = "EDITOR") {
  const client = await owner();
  await client.call("post", "/auth/reauthenticate", {
    password: accounts[0].password,
  });
  const credentials = {
    email: `conta-${randomBytes(8).toString("hex")}@mosaico.local`,
    password: randomBytes(24).toString("base64url"),
  };
  const created = await client.call("post", "/admin/members", {
    ...credentials,
    name: "Conta da equipe",
    role,
    reason: "Cadastro de teste",
  });
  expect(created.status).toBe(201);
  const member = (await client.call("get", "/admin/members")).body.data.find(
    (person: { id: string }) => person.id === created.body.id,
  );
  return { credentials, member };
}

afterAll(async () => {
  await db.$disconnect();
});

test("administrador desativa e reativa uma conta, encerrando sessões e preservando seu espaço no período de retenção", async () => {
  const { credentials, member } = await createPerson();
  const person = new HttpClient(app);
  const secondSession = new HttpClient(app);
  await person.login(credentials);
  await secondSession.login(credentials);
  const link = await person.call("post", "/me/links", {
    title: "Meu link preservado",
    url: "https://example.com/privado",
  });
  expect(link.status).toBe(201);
  const admin = await owner();
  const path = `/admin/members/${member.id}/account-status`;
  const body = {
    version: member.version,
    confirmedTargetId: member.user.id,
    status: "DISABLED",
    reason: "Pausa no acesso da equipe",
  };
  expect((await admin.call("patch", path, body)).status).toBe(200);
  expect((await person.call("get", "/auth/me")).status).toBe(401);
  expect((await secondSession.call("post", "/auth/refresh")).status).toBe(401);
  expect(
    (await new HttpClient(app).call("post", "/auth/login", credentials)).status,
  ).toBe(401);
  const disabled = (await admin.call("get", "/admin/members")).body.data.find(
    (person: { id: string }) => person.id === member.id,
  );
  expect(disabled).toMatchObject({
    status: "SUSPENDED",
    canManageAccount: true,
    user: { status: "DISABLED" },
  });
  expect(
    (await admin.call("patch", path, { ...body, status: "ACTIVE" })).status,
  ).toBe(409);
  expect(
    (
      await admin.call("patch", path, {
        ...body,
        version: disabled.version,
        status: "ACTIVE",
        reason: "Retorno à equipe",
      })
    ).status,
  ).toBe(200);
  await person.login(credentials);
  const links = await person.call("get", "/me/links");
  expect(links.body.data).toContainEqual(
    expect.objectContaining({ id: link.body.id, title: "Meu link preservado" }),
  );
  const events = (await admin.call("get", "/admin/audit-events")).body.data;
  expect(events).toContainEqual(
    expect.objectContaining({
      action: "membership.account.status",
      entityId: member.user.id,
      reason: "Retorno à equipe",
    }),
  );
});

test("exclusão exige confirmação, preserva links oficiais e remove conta, sessões e arquivos pessoais", async () => {
  const { credentials, member } = await createPerson();
  const person = new HttpClient(app);
  await person.login(credentials);
  expect(
    (
      await person.call("post", "/me/links", {
        title: "Meu link a excluir",
        url: "https://example.com/excluir-privado",
      })
    ).status,
  ).toBe(201);
  const official = await person.call("post", "/admin/catalog/links", {
    title: "Link oficial preservado",
    url: "https://example.com/preservar-oficial",
    visibility: "PUBLIC",
    showOnHomepage: true,
  });
  expect(official.status).toBe(201);
  const png = await sharp({
    create: { width: 8, height: 8, channels: 3, background: "#f25017" },
  })
    .png()
    .toBuffer();
  const asset = await person.upload(png);
  expect(asset.status).toBe(201);
  const corporateAsset = await person.upload(png, "CORPORATE_ICON");
  expect(corporateAsset.status).toBe(201);
  expect(
    (
      await person.call("patch", `/admin/catalog/links/${official.body.id}`, {
        version: official.body.version,
        title: official.body.title,
        url: official.body.url,
        visibility: "PUBLIC",
        showOnHomepage: true,
        icon: `asset:${corporateAsset.body.id}`,
      })
    ).status,
  ).toBe(200);
  const admin = await owner();
  const profile = (await admin.call("get", "/auth/me")).body;
  const path = `/admin/members/${member.id}/account`;
  const body = {
    version: member.version,
    confirmedTargetId: member.user.id,
    confirmedEmail: credentials.email,
    reason: "Exclusão solicitada pela equipe",
  };
  expect(
    (
      await admin.call("delete", path, {
        ...body,
        confirmedEmail: "outra@mosaico.local",
      })
    ).status,
  ).toBe(400);
  expect(
    (
      await admin.call("delete", path, {
        ...body,
        confirmedTargetId: profile.id,
      })
    ).status,
  ).toBe(400);
  expect((await admin.call("delete", path, body)).status).toBe(409);
  expect((await person.call("get", "/auth/me")).status).toBe(200);
  expect(
    (
      await admin.call("delete", path, {
        ...body,
        replacementMembershipId: profile.membershipId,
      })
    ).status,
  ).toBe(200);
  expect((await person.call("get", "/auth/me")).status).toBe(401);
  expect((await person.call("post", "/auth/refresh")).status).toBe(401);
  expect(
    (await new HttpClient(app).call("post", "/auth/login", credentials)).status,
  ).toBe(401);
  expect((await admin.call("get", `/assets/${asset.body.id}`)).status).toBe(
    404,
  );
  expect(
    (
      await new HttpClient(app).call(
        "get",
        `/public/assets/${corporateAsset.body.id}`,
      )
    ).status,
  ).toBe(200);
  const people = (await admin.call("get", "/admin/members")).body.data;
  expect(people.some((person: { id: string }) => person.id === member.id)).toBe(
    false,
  );
  const home = (await new HttpClient(app).call("get", "/public/home")).body;
  expect(home.links).toContainEqual(
    expect.objectContaining({ id: official.body.id }),
  );
  const catalog = (await admin.call("get", "/admin/catalog/links")).body.data;
  expect(catalog).toContainEqual(
    expect.objectContaining({
      id: official.body.id,
      responsibleMembershipId: profile.membershipId,
    }),
  );
  const preserved = catalog.find(
    (link: { id: string }) => link.id === official.body.id,
  );
  expect(
    (
      await admin.call("post", `/admin/catalog/links/${preserved.id}/archive`, {
        version: preserved.version,
      })
    ).status,
  ).toBe(200);
  expect((await admin.call("delete", path, body)).status).toBe(404);
  const events = (await admin.call("get", "/admin/audit-events")).body.data;
  expect(events).toContainEqual(
    expect.objectContaining({
      action: "membership.account.deleted",
      entityId: member.user.id,
      reason: body.reason,
    }),
  );
  await admin.call("post", "/auth/reauthenticate", {
    password: accounts[0].password,
  });
  const recreated = await admin.call("post", "/admin/members", {
    email: credentials.email,
    name: "Novo cadastro",
    reason: "Novo cadastro após exclusão",
  });
  expect(recreated.status).toBe(201);
  expect(recreated.body.userId).not.toBe(member.user.id);
});

test("gestão de contas exige sessão administrativa, CSRF, confirmação, motivo e organização correta", async () => {
  const { credentials, member } = await createPerson();
  const admin = await owner();
  const body = {
    version: member.version,
    confirmedTargetId: member.user.id,
    confirmedEmail: credentials.email,
    reason: "Verificação de permissão",
  };
  const actions = [
    {
      method: "patch",
      path: `/admin/members/${member.id}/account-status`,
      body: {
        version: body.version,
        confirmedTargetId: body.confirmedTargetId,
        reason: body.reason,
        status: "DISABLED",
      },
    },
    { method: "delete", path: `/admin/members/${member.id}/account`, body },
  ];
  for (const action of actions) {
    expect(
      (await new HttpClient(app).call(action.method, action.path, action.body))
        .status,
    ).toBe(401);
    for (const account of [accounts[1], accounts[2]]) {
      const person = new HttpClient(app);
      await person.login(account);
      expect(
        (await person.call(action.method, action.path, action.body)).status,
      ).toBe(403);
    }
    expect(
      (
        await admin.call(action.method, action.path, action.body, {
          "X-CSRF-Token": "invalid",
        })
      ).body.error.code,
    ).toBe("CSRF");
    expect(
      (
        await admin.call(action.method, action.path, {
          ...action.body,
          reason: "",
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await admin.call(action.method, action.path, {
          ...action.body,
          version: member.version + 1,
        })
      ).status,
    ).toBe(409);
  }
  const foreign = new HttpClient(app);
  await foreign.login(
    JSON.parse(readFileSync(process.env.TEST_FIXTURE_FILE!, "utf8")).foreign,
  );
  const profile = (await foreign.call("get", "/auth/me")).body;
  expect(
    (
      await admin.call(
        "delete",
        `/admin/members/${profile.membershipId}/account`,
        {
          ...body,
          confirmedTargetId: profile.id,
        },
      )
    ).status,
  ).toBe(404);
  expect(
    (
      await admin.call(
        "patch",
        `/admin/members/${profile.membershipId}/account-status`,
        {
          version: 1,
          confirmedTargetId: profile.id,
          reason: body.reason,
          status: "DISABLED",
        },
      )
    ).status,
  ).toBe(404);
  await new HttpClient(app).login(credentials);
});

test("contas próprias, proprietárias, técnicas, compartilhadas e administradores pares ficam protegidos", async () => {
  const root = await owner();
  const rootProfile = (await root.call("get", "/auth/me")).body;
  const adminAccount = await createPerson("ADMIN");
  const peer = await createPerson("ADMIN");
  const ordinary = await createPerson("MEMBER");
  const admin = new HttpClient(app);
  await admin.login(adminAccount.credentials);
  const assertBlocked = async (client: HttpClient, person: typeof peer) => {
    const body = {
      version: person.member.version,
      confirmedTargetId: person.member.user.id,
      reason: "Tentativa protegida",
    };
    for (const result of [
      await client.call(
        "patch",
        `/admin/members/${person.member.id}/account-status`,
        { ...body, status: "DISABLED" },
      ),
      await client.call(
        "delete",
        `/admin/members/${person.member.id}/account`,
        { ...body, confirmedEmail: person.credentials.email },
      ),
    ])
      expect(result.status).toBe(403);
  };
  await assertBlocked(admin, peer);
  await assertBlocked(admin, adminAccount);
  await assertBlocked(root, {
    credentials: accounts[0],
    member: {
      id: rootProfile.membershipId,
      version: 1,
      user: { id: rootProfile.id },
    },
  });
  const protectedAccount = await createPerson();
  // Arrange another owner while preserving the database's one-owner invariant.
  await db.$transaction([
    db.membership.update({
      where: { id: rootProfile.membershipId },
      data: { role: "ADMIN" },
    }),
    db.membership.update({
      where: { id: protectedAccount.member.id },
      data: { role: "OWNER" },
    }),
  ]);
  try {
    await assertBlocked(root, protectedAccount);
  } finally {
    await db.$transaction([
      db.membership.update({
        where: { id: protectedAccount.member.id },
        data: { role: "EDITOR" },
      }),
      db.membership.update({
        where: { id: rootProfile.membershipId },
        data: { role: "OWNER" },
      }),
    ]);
  }
  await db.user.update({
    where: { id: protectedAccount.member.user.id },
    data: { platformRole: "DEVELOPER_ADMIN" },
  });
  await assertBlocked(root, protectedAccount);
  await db.user.update({
    where: { id: protectedAccount.member.user.id },
    data: { platformRole: "USER" },
  });
  const foreign = new HttpClient(app);
  await foreign.login(
    JSON.parse(readFileSync(process.env.TEST_FIXTURE_FILE!, "utf8")).foreign,
  );
  const foreignProfile = (await foreign.call("get", "/auth/me")).body;
  await db.membership.create({
    data: {
      organizationId: foreignProfile.organization.id,
      userId: protectedAccount.member.user.id,
    },
  });
  await assertBlocked(root, protectedAccount);
  const listed = (await root.call("get", "/admin/members")).body.data.find(
    (person: { id: string }) => person.id === protectedAccount.member.id,
  );
  expect(listed.canManageAccount).toBe(false);
  expect(listed.user).not.toHaveProperty("memberships");
  expect(
    (
      await admin.call(
        "delete",
        `/admin/members/${ordinary.member.id}/account`,
        {
          version: ordinary.member.version,
          confirmedTargetId: ordinary.member.user.id,
          confirmedEmail: ordinary.credentials.email,
          reason: "Limpeza autorizada pelo administrador",
        },
      )
    ).status,
  ).toBe(200);
  expect(
    (
      await root.call("delete", `/admin/members/${peer.member.id}/account`, {
        version: peer.member.version,
        confirmedTargetId: peer.member.user.id,
        confirmedEmail: peer.credentials.email,
        reason: "Exclusão autorizada pelo proprietário",
      })
    ).status,
  ).toBe(200);
});

test("exclusão não torna público um arquivo pessoal referenciado por outro espaço", async () => {
  const { credentials, member } = await createPerson("MEMBER");
  const person = new HttpClient(app);
  await person.login(credentials);
  const png = await sharp({
    create: { width: 8, height: 8, channels: 3, background: "#fb8627" },
  })
    .png()
    .toBuffer();
  const asset = await person.upload(png, "PERSONAL_ICON");
  expect(asset.status).toBe(201);
  const other = new HttpClient(app);
  await other.login(accounts[1]);
  const reference = await other.call("post", "/me/links", {
    title: "Referência externa ao espaço",
    url: "https://example.com/referencia-privada",
  });
  expect(reference.status).toBe(201);
  // Arrange a reference persisted before style.icon enforced asset ownership.
  await db.personalLink.update({
    where: { id: reference.body.id },
    data: { style: { icon: `asset:${asset.body.id}` } },
  });
  expect((await other.call("get", `/assets/${asset.body.id}`)).status).toBe(
    404,
  );
  const admin = await owner();
  const body = {
    version: member.version,
    confirmedTargetId: member.user.id,
    confirmedEmail: credentials.email,
    reason: "Exclusão com referência externa",
  };
  const path = `/admin/members/${member.id}/account`;
  const deleted = await admin.call("delete", path, body);
  expect(deleted.status).toBe(409);
  expect(deleted.body.error.code).toBe("ASSET_IN_USE");
  expect((await person.call("get", "/auth/me")).status).toBe(200);
  expect((await person.call("get", `/assets/${asset.body.id}`)).status).toBe(
    200,
  );
  expect((await other.call("get", `/assets/${asset.body.id}`)).status).toBe(
    404,
  );
  expect(
    (
      await other.call("patch", `/me/links/${reference.body.id}`, {
        version: reference.body.version,
        title: reference.body.title,
        url: reference.body.url,
        style: {},
      })
    ).status,
  ).toBe(200);
  expect((await admin.call("delete", path, body)).status).toBe(200);
  expect((await other.call("get", `/assets/${asset.body.id}`)).status).toBe(
    404,
  );
});

test("ícone no estilo respeita a privacidade ao criar e editar links", async () => {
  const { credentials } = await createPerson();
  const person = new HttpClient(app);
  await person.login(credentials);
  const png = await sharp({
    create: { width: 8, height: 8, channels: 3, background: "#ffffff" },
  })
    .png()
    .toBuffer();
  const asset = await person.upload(png, "PERSONAL_ICON");
  expect(asset.status).toBe(201);
  const other = new HttpClient(app);
  await other.login(accounts[1]);
  const body = {
    title: "Ícone privado no estilo",
    url: "https://example.com/icone-privado",
    style: { icon: `asset:${asset.body.id}` },
  };
  expect((await other.call("post", "/me/links", body)).status).toBe(404);
  const existing = await other.call("post", "/me/links", {
    ...body,
    style: {},
  });
  expect(existing.status).toBe(201);
  expect(
    (
      await other.call("patch", `/me/links/${existing.body.id}`, {
        ...body,
        version: existing.body.version,
      })
    ).status,
  ).toBe(404);
  const item = await other.call("post", "/me/dashboard/items", {
    personalLinkId: existing.body.id,
  });
  expect(item.status).toBe(201);
  const dashboard = (await other.call("get", "/me/dashboard")).body;
  expect(
    (
      await other.call("patch", `/me/dashboard/items/${item.body.id}`, {
        version: dashboard.version,
        personalLink: { ...body, version: existing.body.version },
      })
    ).status,
  ).toBe(404);
  expect((await person.call("post", "/admin/catalog/links", body)).status).toBe(
    404,
  );
  expect((await person.call("post", "/me/links", body)).status).toBe(201);
  const corporate = await person.upload(png, "CORPORATE_ICON");
  expect(corporate.status).toBe(201);
  expect(
    (
      await other.call("post", "/me/links", {
        ...body,
        style: { icon: `asset:${corporate.body.id}` },
      })
    ).status,
  ).toBe(201);
});
