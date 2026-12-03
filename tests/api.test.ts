import { readFileSync, readdirSync, existsSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { SignJWT, importPKCS8 } from "jose";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { app } from "../server/app.js";
import { db } from "../server/config.js";
import { HttpClient } from "./http.js";

const accounts = JSON.parse(readFileSync(".local/access.json", "utf8")) as {
  email: string;
  password: string;
}[];
const member = new HttpClient(app);
beforeAll(async () => {
  await member.login(accounts[1]);
});
afterAll(async () => {
  await db.$disconnect();
});

test("JWT adulterado, expirado ou com contexto, tipo, emissor e audiência incorretos não autoriza leitura", async () => {
  const client = new HttpClient(app);
  await client.login(accounts[1]);
  const user = (await client.call("get", "/auth/me")).body;
  const session = (await client.call("get", "/me/sessions")).body[0];
  const key = await importPKCS8(
    JSON.parse(readFileSync(".local/keys.json", "utf8")).privateKey,
    "RS256",
  );
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    sub: user.id,
    sid: session.id,
    jti: "test-access",
    type: "access",
    context: "PORTAL",
    cv: 1,
    iss: "mosaico-links",
    aud: "PORTAL",
    iat: now,
    nbf: now - 1,
    exp: now + 900,
  };
  const sign = (patch: Record<string, unknown>) =>
    new SignJWT({ ...claims, ...patch })
      .setProtectedHeader({ alg: "RS256", typ: "JWT" })
      .sign(key);
  const valid = await sign({});
  const publicClient = new HttpClient(app);
  expect(
    (
      await publicClient.call("get", "/catalog/links", undefined, {
        Cookie: `__Host-access=${valid}`,
      })
    ).status,
  ).toBe(200);
  for (const patch of [
    { exp: now - 1 },
    { nbf: now + 3600, exp: now + 7200 },
    { iss: "outro-emissor" },
    { aud: "outra-audiencia" },
    { context: "PLATFORM", aud: "PLATFORM" },
    { type: "refresh" },
    { cv: 999 },
  ])
    expect(
      (
        await publicClient.call("get", "/catalog/links", undefined, {
          Cookie: `__Host-access=${await sign(patch)}`,
        })
      ).status,
    ).toBe(401);
  const wrongAlgorithm = await new SignJWT(claims)
    .setProtectedHeader({ alg: "HS256" })
    .sign(randomBytes(32));
  for (const token of [wrongAlgorithm, valid.slice(0, -8) + "invalid0"])
    expect(
      (
        await publicClient.call("get", "/catalog/links", undefined, {
          Cookie: `__Host-access=${token}`,
        })
      ).status,
    ).toBe(401);
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    vi.setSystemTime(Date.now() + 8 * 86400000);
    expect((await client.call("post", "/auth/refresh")).status).toBe(401);
  } finally {
    vi.useRealTimers();
  }
});

test("colaborador favorita um recurso uma única vez e o encontra após entrar novamente", async () => {
  const catalog = await member.call("get", "/catalog/links?q=GitHub");
  const target = catalog.body.data[0];
  expect(target.title).toBe("GitHub");
  const first = await member.call("post", "/me/dashboard/items", {
    catalogLinkId: target.id,
    favorite: true,
  });
  expect(first.status).toBe(201);
  const second = await member.call("post", "/me/dashboard/items", {
    catalogLinkId: target.id,
    favorite: true,
  });
  expect(second.body.id).toBe(first.body.id);
  const anotherDevice = new HttpClient(app);
  await anotherDevice.login(accounts[1]);
  const panel = await anotherDevice.call("get", "/me/dashboard");
  expect(
    panel.body.items.filter(
      (item: { catalogLinkId: string; favorite: boolean }) =>
        item.catalogLinkId === target.id && item.favorite,
    ),
  ).toHaveLength(1);
});

test("colaborador atualiza o próprio nome com controle de versão e outro login encontra o nome salvo", async () => {
  const initial = (await member.call("get", "/auth/me")).body;
  const saved = await member.call("patch", "/me/profile", {
    version: initial.version,
    name: "Ana de teste",
  });
  expect(saved.status).toBe(200);
  expect(
    (
      await member.call("patch", "/me/profile", {
        version: initial.version,
        name: "Nome antigo",
      })
    ).status,
  ).toBe(409);
  const another = new HttpClient(app);
  await another.login(accounts[1]);
  expect((await another.call("get", "/auth/me")).body.displayName).toBe(
    "Ana de teste",
  );
  expect(
    (
      await member.call("patch", "/me/profile", {
        version: saved.body.version,
        name: initial.displayName,
      })
    ).status,
  ).toBe(200);
});

test("colaborador organiza um grupo e uma edição concorrente antiga não sobrescreve o painel", async () => {
  const original = (await member.call("get", "/me/dashboard")).body;
  const created = await member.call("post", "/me/dashboard/sections", {
    name: "Grupo de teste",
    version: original.version,
  });
  expect(created.status).toBe(201);
  const current = (await member.call("get", "/me/dashboard")).body;
  const changed = await member.call("patch", "/me/dashboard", {
    version: current.version,
    layout: "list",
  });
  expect(changed.status).toBe(200);
  const stale = await member.call("patch", "/me/dashboard", {
    version: current.version,
    layout: "grid",
  });
  expect(stale.status).toBe(409);
  expect((await member.call("get", "/me/dashboard")).body.layout).toBe("list");
  const latest = (await member.call("get", "/me/dashboard")).body;
  await member.call("delete", `/me/dashboard/sections/${created.body.id}`, {
    targetSectionId: latest.sections.find(
      (s: { isDefault: boolean }) => s.isDefault,
    ).id,
    version: latest.version,
  });
});

test("colaborador move um cartão entre grupos sem perder os demais itens", async () => {
  const panel = (await member.call("get", "/me/dashboard")).body;
  const moving = panel.items[0].id;
  const target = panel.sections.find(
    (s: { isDefault: boolean }) => s.isDefault,
  ).id;
  const order = panel.order.map((group: { id: string; itemIds: string[] }) => ({
    id: group.id,
    itemIds:
      group.id === target
        ? [...group.itemIds.filter((id) => id !== moving), moving]
        : group.itemIds.filter((id) => id !== moving),
  }));
  const saved = await member.call("put", "/me/dashboard/order", {
    version: panel.version,
    sections: order,
  });
  expect(saved.status).toBe(200);
  const result = (await member.call("get", "/me/dashboard")).body;
  expect(
    result.items.find((item: { id: string }) => item.id === moving)
      .dashboardSectionId,
  ).toBe(target);
  expect(result.items).toHaveLength(panel.items.length);
});

test("colaborador salva o tema e o servidor rejeita cores ilegíveis", async () => {
  const panel = (await member.call("get", "/me/dashboard")).body;
  const saved = await member.call("patch", "/me/dashboard", {
    version: panel.version,
    mode: "dark",
    themeOverrides: { accent: "#245943" },
  });
  expect(saved.status).toBe(200);
  const current = (await member.call("get", "/me/dashboard")).body;
  expect(current.mode).toBe("dark");
  const invalid = await member.call("patch", "/me/dashboard", {
    version: current.version,
    themeOverrides: { background: "#ffffff", text: "#ffffff" },
  });
  expect(invalid.status).toBe(400);
  expect(
    (await member.call("get", "/me/dashboard")).body.themeOverrides,
  ).toEqual({ accent: "#245943" });
});

test("desfavoritar mantém o cartão e remover do painel preserva o link pessoal", async () => {
  const created = await member.call("post", "/me/links", {
    title: "Caderno privado",
    url: "https://example.com/caderno",
    addToDashboard: true,
  });
  expect(created.status).toBe(201);
  const panel = (await member.call("get", "/me/dashboard")).body;
  const item = panel.items.find(
    (i: { personalLinkId: string }) => i.personalLinkId === created.body.id,
  );
  const updated = await member.call("patch", `/me/dashboard/items/${item.id}`, {
    version: panel.version,
    favorite: false,
    labelOverride: "Meu caderno",
  });
  expect(updated.status).toBe(200);
  const current = (await member.call("get", "/me/dashboard")).body;
  expect(
    current.items.find((i: { id: string }) => i.id === item.id).labelOverride,
  ).toBe("Meu caderno");
  expect(
    (
      await member.call("delete", `/me/dashboard/items/${item.id}`, {
        version: current.version,
      })
    ).status,
  ).toBe(200);
  expect(
    (await member.call("get", "/me/links?q=Caderno")).body.data[0].id,
  ).toBe(created.body.id);
});

test("programador autenticado redefine senha sem reconfirmar sua senha e revoga sessões anteriores", async () => {
  const programmer = new HttpClient(app);
  await programmer.login(accounts[0], "PLATFORM");
  const target = new HttpClient(app);
  await target.login(accounts[2]);
  const users = await programmer.call("get", "/platform/users");
  expect(users.status).toBe(200);
  const user = users.body.data.find(
    (u: { emailNormalized: string }) => u.emailNormalized === accounts[2].email,
  );
  expect(user).not.toHaveProperty("passwordHash");
  const password = randomBytes(6).toString("base64url");
  const body = {
    password,
    reason: "Teste de recuperação assistida",
    confirmedTargetId: user.id,
  };
  expect(
    (
      await programmer.call("post", `/platform/users/${user.id}/password`, {
        ...body,
        password: "curta12",
      })
    ).status,
  ).toBe(400);
  expect(
    (await member.call("post", `/platform/users/${user.id}/password`, body))
      .status,
  ).toBe(403);
  expect(
    (await programmer.call("post", `/platform/users/${user.id}/password`, body))
      .status,
  ).toBe(200);
  expect((await target.call("get", "/auth/me")).status).toBe(401);
  await target.login({ email: accounts[2].email, password });
  expect((await target.call("get", "/auth/me")).status).toBe(200);
  expect(
    (
      await programmer.call("post", `/platform/users/${user.id}/password`, {
        ...body,
        password: accounts[2].password,
        reason: "Encerrar fixture de recuperação",
      })
    ).status,
  ).toBe(200);
});

test("administrador convida e revoga enquanto colaborador não acessa a gestão de membros", async () => {
  const owner = new HttpClient(app);
  await owner.login(accounts[0]);
  expect((await member.call("get", "/admin/members")).status).toBe(403);
  const created = await owner.call("post", "/admin/invites", {
    email: "convidado@mosaico.local",
    role: "MEMBER",
  });
  expect(created.status).toBe(201);
  expect(created.body).not.toHaveProperty("token");
  const invites = await owner.call("get", "/admin/invites");
  expect(
    invites.body.data.find((i: { id: string }) => i.id === created.body.id)
      .status,
  ).toBe("PENDING");
  expect(
    (
      await owner.call("post", `/admin/invites/${created.body.id}/revoke`, {
        version: created.body.version,
      })
    ).status,
  ).toBe(200);
  const after = await owner.call("get", "/admin/invites");
  expect(
    after.body.data.find((i: { id: string }) => i.id === created.body.id)
      .status,
  ).toBe("REVOKED");
});

test("suspensão revoga acesso do colaborador e a gestão técnica preserva o proprietário", async () => {
  const owner = new HttpClient(app);
  await owner.login(accounts[0]);
  const people = (await owner.call("get", "/admin/members")).body.data;
  const target = people.find(
    (person: { user: { emailNormalized: string } }) =>
      person.user.emailNormalized === accounts[1].email,
  );
  expect(
    (
      await owner.call("patch", `/admin/members/${target.id}`, {
        version: target.version,
        status: "SUSPENDED",
      })
    ).status,
  ).toBe(200);
  expect((await member.call("get", "/me/dashboard")).status).toBe(401);
  const suspended = (await owner.call("get", "/admin/members")).body.data.find(
    (person: { id: string }) => person.id === target.id,
  );
  expect(
    (
      await owner.call("patch", `/admin/members/${target.id}`, {
        version: suspended.version,
        status: "ACTIVE",
      })
    ).status,
  ).toBe(200);
  await member.login(accounts[1]);
  const programmer = new HttpClient(app);
  await programmer.login(accounts[0], "PLATFORM");
  await programmer.call("post", "/auth/reauthenticate", {
    password: accounts[0].password,
  });
  const self = (await programmer.call("get", "/auth/me")).body;
  expect(
    (
      await programmer.call("patch", `/platform/users/${self.id}/status`, {
        status: "DISABLED",
        reason: "Teste da proteção do proprietário",
      })
    ).status,
  ).toBe(409);
});

test("colaborador renomeia um grupo e restaura o painel preservando links e favoritos", async () => {
  const before = (await member.call("get", "/me/dashboard")).body;
  const group = before.sections.find(
    (s: { isDefault: boolean }) => !s.isDefault,
  );
  expect(
    (
      await member.call("patch", `/me/dashboard/sections/${group.id}`, {
        name: "Rotina",
        version: before.version,
      })
    ).status,
  ).toBe(200);
  const current = (await member.call("get", "/me/dashboard")).body;
  expect(
    current.sections.find((s: { id: string }) => s.id === group.id).name,
  ).toBe("Rotina");
  expect(
    (
      await member.call("post", "/me/dashboard/reset", {
        scope: "ALL",
        version: current.version,
      })
    ).status,
  ).toBe(200);
  const reset = (await member.call("get", "/me/dashboard")).body;
  expect(reset.sections).toHaveLength(1);
  expect(reset.sections[0].name).toBe("Geral");
  expect(reset.items).toHaveLength(before.items.length);
  expect(
    reset.items.filter((i: { favorite: boolean }) => i.favorite),
  ).toHaveLength(
    before.items.filter((i: { favorite: boolean }) => i.favorite).length,
  );
});

test("transferência de propriedade mantém exatamente um proprietário e pode ser devolvida", async () => {
  const owner = new HttpClient(app);
  await owner.login(accounts[0]);
  const people = (await owner.call("get", "/admin/members")).body.data;
  const original = people.find(
    (person: { role: string }) => person.role === "OWNER",
  );
  const recipient = people.find(
    (person: { user: { emailNormalized: string } }) =>
      person.user.emailNormalized === accounts[1].email,
  );
  await owner.call("patch", `/admin/members/${recipient.id}`, {
    version: recipient.version,
    role: "ADMIN",
  });
  await owner.call("post", "/auth/reauthenticate", {
    password: accounts[0].password,
  });
  const organization = (await owner.call("get", "/organization")).body;
  expect(
    (
      await owner.call("post", "/organization/transfer-ownership", {
        version: organization.version,
        targetMembershipId: recipient.id,
      })
    ).status,
  ).toBe(200);
  const after = (await owner.call("get", "/admin/members")).body.data;
  expect(
    after.filter((person: { role: string }) => person.role === "OWNER"),
  ).toHaveLength(1);
  expect(
    after.find((person: { id: string }) => person.id === original.id).role,
  ).toBe("ADMIN");
  await member.login(accounts[1]);
  await member.call("post", "/auth/reauthenticate", {
    password: accounts[1].password,
  });
  const latest = (await member.call("get", "/organization")).body;
  expect(
    (
      await member.call("post", "/organization/transfer-ownership", {
        version: latest.version,
        targetMembershipId: original.id,
      })
    ).status,
  ).toBe(200);
  const latestRecipient = (
    await owner.call("get", "/admin/members")
  ).body.data.find((person: { id: string }) => person.id === recipient.id);
  await owner.call("patch", `/admin/members/${recipient.id}`, {
    version: latestRecipient.version,
    role: "MEMBER",
  });
  await member.login(accounts[1]);
});

test("programador provisiona uma conta pendente sem conceder privilégios técnicos", async () => {
  const programmer = new HttpClient(app);
  await programmer.login(accounts[0], "PLATFORM");
  await programmer.call("post", "/auth/reauthenticate", {
    password: accounts[0].password,
  });
  const created = await programmer.call("post", "/platform/users", {
    email: "novo@mosaico.local",
    name: "Nova pessoa",
    reason: "Preparar primeiro acesso",
    platformRole: "DEVELOPER_ADMIN",
  });
  expect(created.status).toBe(201);
  expect(created.body.generatedPassword.length).toBeGreaterThanOrEqual(15);
  const account = (
    await programmer.call("get", "/platform/users?q=novo@mosaico.local")
  ).body.data[0];
  expect(account.status).toBe("PENDING_ACTIVATION");
  expect(account.platformRole).toBe("USER");
  expect(account).not.toHaveProperty("passwordHash");
  const manual = await programmer.call("post", "/platform/users", {
    email: "oito@mosaico.local",
    name: "Senha com oito",
    reason: "Acesso manual",
    password: randomBytes(6).toString("base64url"),
  });
  expect(manual.status).toBe(201);
  expect(manual.body).not.toHaveProperty("generatedPassword");
});

test("somente administrador atualiza a identidade da organização com controle de versão", async () => {
  const owner = new HttpClient(app);
  await owner.login(accounts[0]);
  const current = (await owner.call("get", "/organization")).body;
  expect(
    (
      await member.call("patch", "/organization", {
        name: "Inválido",
        version: current.version,
      })
    ).status,
  ).toBe(403);
  const saved = await owner.call("patch", "/organization", {
    name: "Mosaico Labs",
    description: "Um espaço de conexões",
    version: current.version,
  });
  expect(saved.status).toBe(200);
  expect((await owner.call("get", "/organization")).body.description).toBe(
    "Um espaço de conexões",
  );
  expect(
    (
      await owner.call("patch", "/organization", {
        name: "Versão antiga",
        version: current.version,
      })
    ).status,
  ).toBe(409);
});

test("publicação material da política solicita nova ciência sem ativar cookies opcionais", async () => {
  const visitor = new HttpClient(app);
  const original = (await visitor.call("get", "/public/cookie-policy")).body;
  await visitor.call("post", "/cookie-preferences", {
    policyVersion: original.version,
    action: "ACKNOWLEDGED",
  });
  expect((await visitor.call("get", "/cookie-preferences")).body.recorded).toBe(
    true,
  );
  const programmer = new HttpClient(app);
  await programmer.login(accounts[0], "PLATFORM");
  await programmer.call("post", "/auth/reauthenticate", {
    password: accounts[0].password,
  });
  const technical = (await programmer.call("get", "/platform/cookie-policy"))
    .body;
  const publish = await programmer.call("put", "/platform/cookie-policy", {
    version: technical.version,
    content:
      "Usamos somente cookies necessários para acesso e proteção das preferências.",
    material: true,
  });
  expect(publish.status).toBe(200);
  const changed = (await visitor.call("get", "/cookie-preferences")).body;
  expect(changed.recorded).toBe(false);
  expect(changed.optional).toBe(false);
  expect(changed.policyVersion).toBe(original.version + 1);
  const events = await programmer.call("get", "/platform/security-events");
  expect(events.status).toBe(200);
  expect(
    events.body.data.some(
      (event: { action: string }) =>
        event.action === "security.cookie-policy.published",
    ),
  ).toBe(true);
});

test("programador revoga sessões sem alterar a senha do colaborador", async () => {
  const programmer = new HttpClient(app);
  await programmer.login(accounts[0], "PLATFORM");
  await programmer.call("post", "/auth/reauthenticate", {
    password: accounts[0].password,
  });
  const target = (
    await programmer.call(
      "get",
      `/platform/users?q=${encodeURIComponent(accounts[1].email)}`,
    )
  ).body.data[0];
  expect(
    (
      await programmer.call(
        "post",
        `/platform/users/${target.id}/revoke-sessions`,
        { reason: "Encerrar acesso de dispositivo perdido" },
      )
    ).status,
  ).toBe(200);
  expect((await member.call("get", "/auth/me")).status).toBe(401);
  await member.login(accounts[1]);
  expect((await member.call("get", "/auth/me")).status).toBe(200);
});

test("upload privado pode ser lido pelo dono e não pelo administrador ou visitante", async () => {
  const image = await sharp({
    create: { width: 2, height: 2, channels: 4, background: "#245943" },
  })
    .png()
    .toBuffer();
  const uploaded = await member.upload(image);
  expect(uploaded.status).toBe(201);
  const owner = new HttpClient(app);
  await owner.login(accounts[0]);
  expect((await owner.call("get", `/assets/${uploaded.body.id}`)).status).toBe(
    404,
  );
  expect(
    (await new HttpClient(app).call("get", `/assets/${uploaded.body.id}`))
      .status,
  ).toBe(401);
  const own = await member.call("get", `/assets/${uploaded.body.id}`);
  expect(own.status).toBe(200);
  expect(own.headers["content-type"]).toContain("image/webp");
  expect((await member.upload(Buffer.from("arquivo falso"))).status).toBe(400);
  expect(
    (await member.call("delete", `/assets/${uploaded.body.id}`)).status,
  ).toBe(200);
});

test("convite entregue pelo worker permite o primeiro acesso uma única vez", async () => {
  const programmer = new HttpClient(app);
  await programmer.login(accounts[0], "PLATFORM");
  await programmer.call("post", "/auth/reauthenticate", {
    password: accounts[0].password,
  });
  const email = "onboarding@mosaico.local";
  const password = randomBytes(24).toString("base64url");
  expect(
    (
      await programmer.call("post", "/platform/users", {
        email,
        name: "Pessoa convidada",
        password,
        reason: "Preparar onboarding",
      })
    ).status,
  ).toBe(201);
  const owner = new HttpClient(app);
  await owner.login(accounts[0]);
  expect(
    (await owner.call("post", "/admin/invites", { email, role: "MEMBER" }))
      .status,
  ).toBe(201);
  await promisify(execFile)(
    process.execPath,
    ["node_modules/tsx/dist/cli.mjs", "server/worker.ts", "--once"],
    { env: { ...process.env, MAIL_MODE: "preview" } },
  );
  const directory = process.env.MAIL_PREVIEW_DIR!;
  const deliveries = existsSync(directory)
    ? readdirSync(directory).map((file) =>
        JSON.parse(readFileSync(path.join(directory, file), "utf8")),
      )
    : [];
  const received = deliveries.find((mail) => mail.to === email);
  expect(received).toBeDefined();
  const token = new URL(received.url).hash.slice(1);
  const invited = new HttpClient(app);
  expect(
    (
      await invited.call("get", "/invites/inspect", undefined, {
        "x-invite-token": token,
      })
    ).body.provisioned,
  ).toBe(true);
  expect(
    (
      await invited.call("post", "/invites/accept", {
        token,
        name: "Pessoa convidada",
        password,
      })
    ).status,
  ).toBe(200);
  expect((await invited.call("get", "/me/dashboard")).body.items).toHaveLength(
    6,
  );
  expect(
    (
      await invited.call("post", "/invites/accept", {
        token,
        name: "Duplicada",
        password,
      })
    ).status,
  ).toBe(400);
});

test("cores do modo escuro são preservadas separadamente do modo claro", async () => {
  const current = (await member.call("get", "/me/dashboard")).body;
  const theme = {
    background: "#f5f8f6",
    text: "#183c30",
    dark: { background: "#14251e", surface: "#20372b", text: "#edf5ef" },
  };
  expect(
    (
      await member.call("patch", "/me/dashboard", {
        version: current.version,
        themeOverrides: theme,
        mode: "dark",
      })
    ).status,
  ).toBe(200);
  expect(
    (await member.call("get", "/me/dashboard")).body.themeOverrides,
  ).toEqual(theme);
});

test("personalização impede um indicador de foco sem contraste no modo claro e escuro", async () => {
  const panel = (await member.call("get", "/me/dashboard")).body;
  expect(
    (
      await member.call("patch", "/me/dashboard", {
        version: panel.version,
        themeOverrides: { focus: "#f5f8f6" },
      })
    ).status,
  ).toBe(400);
  expect(
    (
      await member.call("patch", "/me/dashboard", {
        version: panel.version,
        themeOverrides: { dark: { focus: "#14251e" } },
      })
    ).status,
  ).toBe(400);
});

test("valor nulo remove apenas o override solicitado e mantém as outras preferências", async () => {
  const initial = (await member.call("get", "/me/dashboard")).body;
  const item = initial.items[0];
  await member.call("patch", `/me/dashboard/items/${item.id}`, {
    version: initial.version,
    styleOverrides: { background: "#e6f3df", color: "#183c30" },
  });
  const current = (await member.call("get", "/me/dashboard")).body;
  expect(
    (
      await member.call("patch", `/me/dashboard/items/${item.id}`, {
        version: current.version,
        styleOverrides: { background: null },
      })
    ).status,
  ).toBe(200);
  const actual = (await member.call("get", "/me/dashboard")).body.items.find(
    (i: { id: string }) => i.id === item.id,
  );
  expect(actual.styleOverrides).toEqual({ color: "#183c30" });
});

test("renovações concorrentes antigas não encerram a sessão dentro da janela de disputa", async () => {
  const active = new HttpClient(app);
  await active.login(accounts[1]);
  const inFlight = active.fork();
  expect((await active.call("post", "/auth/refresh")).status).toBe(200);
  expect((await active.call("post", "/auth/refresh")).status).toBe(200);
  expect((await inFlight.call("post", "/auth/refresh")).status).toBe(409);
  expect((await active.call("get", "/auth/me")).status).toBe(200);
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    vi.setSystemTime(Date.now() + 6000);
    expect((await inFlight.call("post", "/auth/refresh")).status).toBe(401);
    expect((await active.call("get", "/auth/me")).status).toBe(401);
  } finally {
    vi.useRealTimers();
  }
});

test("outra organização e outro usuário não acessam referências privadas por IDs conhecidos", async () => {
  const foreign = new HttpClient(app);
  await foreign.login(
    JSON.parse(readFileSync(process.env.TEST_FIXTURE_FILE!, "utf8")).foreign,
  );
  const other = (await foreign.call("get", "/catalog/links")).body.data[0];
  expect(other.title).toBe("Recurso da outra empresa");
  expect(
    (await member.call("get", "/catalog/links")).body.data.some(
      (l: { id: string }) => l.id === other.id,
    ),
  ).toBe(false);
  expect(
    (
      await member.call("post", "/me/dashboard/items", {
        catalogLinkId: other.id,
      })
    ).status,
  ).toBe(404);
  const privateLink = (
    await member.call("post", "/me/links", {
      title: "Recurso privado",
      url: "https://example.com/privado",
      addToDashboard: true,
    })
  ).body;
  const owner = new HttpClient(app);
  await owner.login(accounts[0]);
  for (const client of [foreign, owner]) {
    expect(
      (
        await client.call("patch", `/me/links/${privateLink.id}`, {
          version: privateLink.version,
          title: "Tentativa",
          url: privateLink.url,
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await client.call("post", "/me/dashboard/items", {
          personalLinkId: privateLink.id,
        })
      ).status,
    ).toBe(404);
    expect(
      (await client.call("get", "/me/links?q=Recurso%20privado")).body.total,
    ).toBe(0);
  }
});

test("destinos perigosos são rejeitados e o membro não administra o catálogo nem a plataforma", async () => {
  for (const url of [
    "javascript:alert(1)",
    "data:text/html,oi",
    "file:///etc/passwd",
    "https://user:senha@example.com",
    "http://example.com",
    "https://127.0.0.1",
    "https://intranet.local",
  ]) {
    expect(
      (await member.call("post", "/me/links", { title: "Destino", url }))
        .status,
      url,
    ).toBe(400);
  }
  expect(
    (
      await member.call("post", "/admin/catalog/links", {
        title: "Teste",
        url: "https://example.com",
      })
    ).status,
  ).toBe(403);
  expect((await member.call("get", "/platform/users")).status).toBe(403);
  const anonymous = new HttpClient(app);
  for (const route of [
    "/catalog/links",
    "/me/links",
    "/me/dashboard",
    "/admin/members",
  ])
    expect((await anonymous.call("get", route)).status).toBe(401);
  const wrongOrigin = member.fork();
  expect(
    (
      await wrongOrigin.call("post", "/auth/logout", undefined, {
        Origin: "https://evil.example",
      })
    ).status,
  ).toBe(403);
});

test("atualizar, arquivar e restaurar link oficial conserva favorito, grupo e cor pessoais", async () => {
  const owner = new HttpClient(app);
  await owner.login(accounts[0]);
  const link = (
    await owner.call("post", "/admin/catalog/links", {
      title: "Fluxo de arquivo",
      url: "https://example.com/antes",
    })
  ).body;
  expect(link.id).toBeDefined();
  const added = (
    await member.call("post", "/me/dashboard/items", {
      catalogLinkId: link.id,
      favorite: true,
    })
  ).body;
  let panel = (await member.call("get", "/me/dashboard")).body;
  expect(
    (
      await member.call("patch", `/me/dashboard/items/${added.id}`, {
        version: panel.version,
        styleOverrides: { background: "#e6f3df", color: "#183c30" },
      })
    ).status,
  ).toBe(200);
  const updated = (
    await owner.call("patch", `/admin/catalog/links/${link.id}`, {
      ...link,
      version: link.version,
      url: "https://example.com/depois",
    })
  ).body;
  panel = (await member.call("get", "/me/dashboard")).body;
  expect(
    panel.items.find((i: { id: string }) => i.id === added.id).link.url,
  ).toBe("https://example.com/depois");
  expect(
    (
      await owner.call("post", `/admin/catalog/links/${link.id}/archive`, {
        version: updated.version,
      })
    ).status,
  ).toBe(200);
  expect(
    (await member.call("get", "/me/dashboard")).body.items.some(
      (i: { id: string }) => i.id === added.id,
    ),
  ).toBe(false);
  const archived = (
    await owner.call("get", "/admin/catalog/links?status=archived&q=Fluxo")
  ).body.data.find((l: { id: string }) => l.id === link.id);
  expect(
    (
      await owner.call("post", `/admin/catalog/links/${link.id}/restore`, {
        version: archived.version,
      })
    ).status,
  ).toBe(200);
  const restored = (await member.call("get", "/me/dashboard")).body.items.find(
    (i: { id: string }) => i.id === added.id,
  );
  expect(restored.favorite).toBe(true);
  expect(restored.dashboardSectionId).toBe(added.dashboardSectionId);
  expect(restored.styleOverrides.background).toBe("#e6f3df");
});

test("ícones enviados mantêm a propriedade do arquivo ao personalizar um cartão", async () => {
  const png = await sharp({
    create: { width: 12, height: 12, channels: 3, background: "#277254" },
  })
    .png()
    .toBuffer();
  const image = (await member.upload(png, "PERSONAL_ICON")).body;
  const panel = (await member.call("get", "/me/dashboard")).body;
  const item = panel.items[0];
  expect(
    (
      await member.call("patch", `/me/dashboard/items/${item.id}`, {
        version: panel.version,
        styleOverrides: { icon: `asset:${image.id}` },
      })
    ).status,
  ).toBe(200);
  const owner = new HttpClient(app);
  await owner.login(accounts[0]);
  const other = (await owner.call("get", "/me/dashboard")).body;
  expect(
    (
      await owner.call("patch", `/me/dashboard/items/${other.items[0].id}`, {
        version: other.version,
        styleOverrides: { icon: `asset:${image.id}` },
      })
    ).status,
  ).toBe(404);
});

test("backup criptografado restaura login, catálogo, painel e arquivo em banco isolado", async () => {
  const directory = path.resolve(process.env.MAIL_PREVIEW_DIR!, "../backup");
  const key = randomBytes(32).toString("hex");
  const cli = promisify(execFile);
  const base = { ...process.env, BACKUP_ENCRYPTION_KEY: key };
  await cli(
    process.execPath,
    ["node_modules/tsx/dist/cli.mjs", "scripts/backup.ts", "create", directory],
    { env: base },
  );
  const url = new URL(process.env.DATABASE_URL!);
  url.searchParams.set("schema", `recovery_${randomBytes(8).toString("hex")}`);
  const env = {
    ...base,
    DATABASE_URL: url.href,
    ASSET_STORAGE_DIR: path.resolve(directory, "../recovered-assets"),
    RESTORE_CONFIRM: "EMPTY_DATABASE",
  };
  await cli(
    process.execPath,
    ["node_modules/prisma/build/index.js", "migrate", "deploy"],
    { env },
  );
  await cli(
    process.execPath,
    [
      "node_modules/tsx/dist/cli.mjs",
      "scripts/backup.ts",
      "restore",
      directory,
    ],
    { env },
  );
  const verified = await cli(
    process.execPath,
    ["node_modules/tsx/dist/cli.mjs", "scripts/recovery-check.ts"],
    {
      env: {
        ...env,
        RECOVERY_EMAIL: accounts[1].email,
        RECOVERY_PASSWORD: accounts[1].password,
      },
    },
  );
  expect(JSON.parse(verified.stdout)).toMatchObject({
    login: true,
    catalog: true,
    dashboard: true,
    asset: true,
  });
}, 60000);
