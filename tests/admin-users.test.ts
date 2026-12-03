import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { afterAll, expect, test } from "vitest";
import { app } from "../server/app.js";
import { db } from "../server/config.js";
import { HttpClient } from "./http.js";

const accounts = JSON.parse(readFileSync(".local/access.json", "utf8"));
const secret = () => randomBytes(24).toString("base64url");
const email = () => `pessoa-${randomBytes(8).toString("hex")}@mosaico.local`;
async function owner() {
  const client = new HttpClient(app);
  await client.login(accounts[0]);
  await client.call("post", "/auth/reauthenticate", {
    password: accounts[0].password,
  });
  return client;
}
afterAll(async () => {
  await db.$disconnect();
});

test("listagens de pessoas não expõem vínculos de outras organizações ou dados de credenciais", async () => {
  const admin = await owner();
  for (const path of ["/admin/members", "/admin/members?eligible=true"]) {
    const response = await admin.call("get", path);
    expect(response.status).toBe(200);
    expect(response.body.data.length).toBeGreaterThan(0);
    for (const member of response.body.data) {
      expect(Object.keys(member.user).sort()).toEqual([
        "displayName",
        "emailNormalized",
        "id",
        "status",
      ]);
    }
  }
});

test("proprietário cria uma pessoa com acesso imediato e espaço próprio, sem privilégio técnico", async () => {
  const admin = await owner();
  const credentials = {
    email: email(),
    password: randomBytes(6).toString("base64url"),
  };
  const created = await admin.call("post", "/admin/members", {
    ...credentials,
    name: "Pessoa da equipe",
    role: "EDITOR",
    reason: "Cadastro da equipe",
  });
  expect(created.status).toBe(201);
  const member = (await admin.call("get", "/admin/members")).body.data.find(
    (item: { id: string }) => item.id === created.body.id,
  );
  expect(member.user).toMatchObject({
    displayName: "Pessoa da equipe",
    emailNormalized: credentials.email,
    status: "ACTIVE",
  });
  expect(member.user).not.toHaveProperty("passwordHash");
  const person = new HttpClient(app);
  await person.login(credentials);
  expect((await person.call("get", "/auth/me")).body).toMatchObject({
    role: "EDITOR",
    platformRole: "USER",
    context: "PORTAL",
  });
  expect((await person.call("get", "/me/home")).status).toBe(200);
});

test("administrador redefine sem reconfirmar sua senha e invalida a senha anterior e as sessões da pessoa", async () => {
  const admin = await owner();
  const credentials = { email: email(), password: secret() };
  const created = await admin.call("post", "/admin/members", {
    ...credentials,
    name: "Redefinir acesso",
    reason: "Cadastro para acesso",
  });
  expect(created.status).toBe(201);
  const person = new HttpClient(app);
  await person.login(credentials);
  const secondSession = new HttpClient(app);
  await secondSession.login(credentials);
  const resettingAdmin = new HttpClient(app);
  await resettingAdmin.login(accounts[0]);
  const newPassword = randomBytes(6).toString("base64url");
  const changed = await resettingAdmin.call(
    "post",
    `/admin/members/${created.body.id}/password`,
    {
      password: newPassword,
      reason: "Recuperação solicitada pela pessoa",
      confirmedTargetId: created.body.userId,
    },
  );
  expect(changed.status).toBe(200);
  expect((await person.call("get", "/auth/me")).status).toBe(401);
  expect((await secondSession.call("post", "/auth/refresh")).status).toBe(401);
  expect(
    (await new HttpClient(app).call("post", "/auth/login", credentials)).status,
  ).toBe(401);
  await new HttpClient(app).login({
    email: credentials.email,
    password: newPassword,
  });
  const events = (await admin.call("get", "/admin/audit-events")).body.data;
  expect(events).toContainEqual(
    expect.objectContaining({
      action: "membership.password.changed",
      entityId: created.body.userId,
      reason: "Recuperação solicitada pela pessoa",
    }),
  );
  expect(JSON.stringify(events)).not.toContain(newPassword);
  expect(JSON.stringify(events)).not.toContain(credentials.password);
});

test("criar acesso exige administração e reautenticação, valida senha e não toma uma conta existente", async () => {
  const admin = new HttpClient(app);
  await admin.login(accounts[0]);
  const body = {
    name: "Validação de acesso",
    email: email(),
    reason: "Cadastro solicitado",
  };
  expect(
    (await admin.call("post", "/admin/members", body)).body.error.code,
  ).toBe("REAUTH_REQUIRED");
  expect(
    (await new HttpClient(app).call("post", "/admin/members", body)).status,
  ).toBe(401);
  for (const account of [accounts[1], accounts[2]]) {
    const person = new HttpClient(app);
    await person.login(account);
    expect((await person.call("post", "/admin/members", body)).status).toBe(
      403,
    );
  }
  await admin.call("post", "/auth/reauthenticate", {
    password: accounts[0].password,
  });
  expect(
    (
      await admin.call("post", "/admin/members", {
        ...body,
        password: "curta12",
      })
    ).status,
  ).toBe(400);
  expect(
    (
      await admin.call("post", "/admin/members", {
        ...body,
        platformRole: "DEVELOPER_ADMIN",
      })
    ).status,
  ).toBe(400);
  const created = await admin.call("post", "/admin/members", body);
  expect(created.status).toBe(201);
  expect(created.body.generatedPassword.length).toBeGreaterThanOrEqual(15);
  expect(created.headers["cache-control"]).toBe("no-store");
  await new HttpClient(app).login({
    email: body.email,
    password: created.body.generatedPassword,
  });
  expect(
    (
      await admin.call("post", "/admin/members", {
        ...body,
        email: body.email.toUpperCase(),
        password: secret(),
      })
    ).status,
  ).toBe(409);
  await new HttpClient(app).login({
    email: body.email,
    password: created.body.generatedPassword,
  });
});

test("administrador gerencia colaboradores sem poder criar administradores ou redefinir contas protegidas", async () => {
  const root = await owner();
  const adminAccount = { email: email(), password: secret() };
  const newAdmin = await root.call("post", "/admin/members", {
    ...adminAccount,
    name: "Administrador",
    role: "ADMIN",
    reason: "Delegar administração",
  });
  expect(newAdmin.status).toBe(201);
  const admin = new HttpClient(app);
  await admin.login(adminAccount);
  await admin.call("post", "/auth/reauthenticate", {
    password: adminAccount.password,
  });
  expect(
    (
      await admin.call("post", "/admin/members", {
        email: email(),
        name: "Sem promoção",
        role: "ADMIN",
        reason: "Tentativa de promoção",
      })
    ).status,
  ).toBe(403);
  const created = await admin.call("post", "/admin/members", {
    email: email(),
    name: "Colaborador",
    role: "MEMBER",
    reason: "Entrada na equipe",
  });
  expect(created.status).toBe(201);
  const body = {
    confirmedTargetId: created.body.userId,
    reason: "Recuperar acesso",
  };
  const unconfirmed = await admin.call(
    "post",
    `/admin/members/${created.body.id}/password`,
    { ...body, confirmedTargetId: newAdmin.body.userId },
  );
  expect(unconfirmed.status).toBe(400);
  const changed = await admin.call(
    "post",
    `/admin/members/${created.body.id}/password`,
    body,
  );
  expect(changed.status).toBe(200);
  expect(changed.body.generatedPassword.length).toBeGreaterThanOrEqual(15);
  const members = (await root.call("get", "/admin/members")).body.data;
  const protectedTargets = members.filter(
    (m: { role: string; id: string }) =>
      m.role === "OWNER" || m.id === newAdmin.body.id,
  );
  for (const target of protectedTargets) {
    expect(
      (
        await admin.call("post", `/admin/members/${target.id}/password`, {
          confirmedTargetId: target.user.id,
          reason: "Tentativa de redefinição",
        })
      ).status,
    ).toBe(403);
  }
  const peer = await root.call("post", "/admin/members", {
    name: "Outro administrador",
    email: email(),
    role: "ADMIN",
    reason: "Administração adicional",
  });
  expect(
    (
      await admin.call("post", `/admin/members/${peer.body.id}/password`, {
        confirmedTargetId: peer.body.userId,
        reason: "Tentativa em conta equivalente",
      })
    ).status,
  ).toBe(403);
  expect(
    (
      await root.call("post", `/admin/members/${peer.body.id}/password`, {
        confirmedTargetId: peer.body.userId,
        reason: "Recuperação autorizada",
      })
    ).status,
  ).toBe(200);
});

test("redefinição exige sessão e permissão e não alcança outras organizações, contas técnicas ou compartilhadas", async () => {
  const admin = await owner();
  const created = await admin.call("post", "/admin/members", {
    email: email(),
    name: "Conta protegida",
    reason: "Verificar proteção",
  });
  const path = `/admin/members/${created.body.id}/password`;
  const body = {
    confirmedTargetId: created.body.userId,
    reason: "Recuperar acesso",
  };
  const notReauthenticated = new HttpClient(app);
  await notReauthenticated.login(accounts[0]);
  expect((await notReauthenticated.call("post", path, body)).status).toBe(200);
  expect((await new HttpClient(app).call("post", path, body)).status).toBe(401);
  for (const account of [accounts[1], accounts[2]]) {
    const person = new HttpClient(app);
    await person.login(account);
    expect((await person.call("post", path, body)).status).toBe(403);
  }
  const foreign = new HttpClient(app);
  await foreign.login(
    JSON.parse(readFileSync(process.env.TEST_FIXTURE_FILE!, "utf8")).foreign,
  );
  const foreignProfile = (await foreign.call("get", "/auth/me")).body;
  expect(
    (
      await admin.call(
        "post",
        `/admin/members/${foreignProfile.membershipId}/password`,
        { ...body, confirmedTargetId: foreignProfile.id },
      )
    ).status,
  ).toBe(404);
  // Arrange a cross-organization account; verify only through the administrative API.
  const association = await db.membership.create({
    data: {
      organizationId: foreignProfile.organization.id,
      userId: created.body.userId,
    },
  });
  expect((await admin.call("post", path, body)).status).toBe(403);
  await db.membership.delete({ where: { id: association.id } });
  await db.user.update({
    where: { id: created.body.userId },
    data: { platformRole: "DEVELOPER_ADMIN" },
  });
  expect((await admin.call("post", path, body)).status).toBe(403);
  await db.user.update({
    where: { id: created.body.userId },
    data: { platformRole: "USER" },
  });
  let listed = (await admin.call("get", "/admin/members")).body.data.find(
    (m: { id: string }) => m.id === created.body.id,
  );
  expect(
    (
      await admin.call("patch", `/admin/members/${listed.id}`, {
        version: listed.version,
        status: "SUSPENDED",
      })
    ).status,
  ).toBe(200);
  expect((await admin.call("post", path, body)).status).toBe(403);
  listed = (await admin.call("get", "/admin/members")).body.data.find(
    (m: { id: string }) => m.id === created.body.id,
  );
  expect(listed.canResetPassword).toBe(false);
});
