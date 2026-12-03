import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { afterAll, expect, test } from "vitest";
import { app } from "../server/app.js";
import { db } from "../server/config.js";
import { HttpClient } from "./http.js";

const accounts = JSON.parse(readFileSync(".local/access.json", "utf8"));
const secret = () => randomBytes(24).toString("base64url");
async function person() {
  const owner = new HttpClient(app);
  await owner.login(accounts[0]);
  await owner.call("post", "/auth/reauthenticate", {
    password: accounts[0].password,
  });
  const credentials = {
    email: "senha-" + randomBytes(8).toString("hex") + "@mosaico.local",
    password: secret(),
  };
  const created = await owner.call("post", "/admin/members", {
    ...credentials,
    name: "Minha conta",
    role: "MEMBER",
    reason: "Conta de teste de senha",
  });
  expect(created.status).toBe(201);
  const client = new HttpClient(app);
  await client.login(credentials);
  return { owner, client, credentials, userId: created.body.userId };
}
afterAll(async () => {
  await db.$disconnect();
});

test("colaborador troca a própria senha com oito caracteres e encerra os acessos sem alterar seu perfil", async () => {
  const { owner, client, credentials, userId } = await person();
  const previousSession = client.fork();
  const otherSession = new HttpClient(app);
  await otherSession.login(credentials);
  const password = randomBytes(6).toString("base64url");
  const response = await client.call("post", "/me/password", {
    currentPassword: credentials.password,
    password,
    passwordConfirmation: password,
  });
  expect(response.status).toBe(200);
  expect(response.body).toEqual({ ok: true });
  expect(response.headers["cache-control"]).toBe("no-store");
  expect((await previousSession.call("get", "/auth/me")).status).toBe(401);
  expect((await otherSession.call("post", "/auth/refresh")).status).toBe(401);
  expect((await client.call("get", "/auth/me")).status).toBe(401);
  expect(
    (await new HttpClient(app).call("post", "/auth/login", credentials)).status,
  ).toBe(401);
  await client.login({ email: credentials.email, password });
  expect((await client.call("get", "/auth/me")).body).toMatchObject({
    id: userId,
    displayName: "Minha conta",
    role: "MEMBER",
    platformRole: "USER",
  });
  const events = (await owner.call("get", "/admin/audit-events")).body.data;
  expect(events).toContainEqual(
    expect.objectContaining({
      action: "account.password.changed",
      actorUserId: userId,
      entityId: userId,
    }),
  );
  expect(JSON.stringify(events)).not.toContain(password);
  expect(JSON.stringify(events)).not.toContain(credentials.password);
});

test("troca exige autenticação, CSRF, senha atual correta e confirmação válida", async () => {
  const { client, credentials, userId } = await person();
  const password = secret();
  const valid = {
    currentPassword: credentials.password,
    password,
    passwordConfirmation: password,
  };
  const anonymous = new HttpClient(app);
  expect((await anonymous.call("post", "/me/password", valid)).status).toBe(
    401,
  );
  expect(
    (
      await client.call("post", "/me/password", valid, {
        "x-csrf-token": "invalid",
      })
    ).status,
  ).toBe(403);
  const wrong = await client.call("post", "/me/password", {
    ...valid,
    currentPassword: secret(),
  });
  expect(wrong.status).toBe(403);
  expect(wrong.body.error.code).toBe("INVALID_CURRENT_PASSWORD");
  for (const input of [
    { ...valid, password: "curta12", passwordConfirmation: "curta12" },
    {
      ...valid,
      password: "x".repeat(129),
      passwordConfirmation: "x".repeat(129),
    },
    { ...valid, password: "", passwordConfirmation: "" },
    { ...valid, passwordConfirmation: undefined },
    {
      ...valid,
      password: credentials.password,
      passwordConfirmation: credentials.password,
    },
    { ...valid, userId },
  ]) {
    expect((await client.call("post", "/me/password", input)).status).toBe(400);
  }
  const mismatch = await client.call("post", "/me/password", {
    ...valid,
    passwordConfirmation: secret(),
  });
  expect(mismatch.status).toBe(400);
  expect(mismatch.body.error.fieldErrors.passwordConfirmation).toBeDefined();
  expect((await client.call("get", "/auth/me")).status).toBe(200);
  await new HttpClient(app).login(credentials);
  expect(
    (
      await new HttpClient(app).call("post", "/auth/login", {
        email: credentials.email,
        password,
      })
    ).status,
  ).toBe(401);
});

test("troca pessoal encerra também sessões técnicas e preserva os papéis da conta", async () => {
  const { client, credentials, userId } = await person();
  await db.user.update({
    where: { id: userId },
    data: { platformRole: "DEVELOPER_ADMIN" },
  });
  const technical = new HttpClient(app);
  await technical.login(credentials, "PLATFORM");
  const password = secret();
  const input = {
    currentPassword: credentials.password,
    password,
    passwordConfirmation: password,
  };
  expect((await technical.call("post", "/me/password", input)).status).toBe(
    403,
  );
  expect((await client.call("post", "/me/password", input)).status).toBe(200);
  expect((await technical.call("get", "/auth/me")).status).toBe(401);
  expect((await technical.call("post", "/auth/refresh")).status).toBe(401);
  await technical.login({ email: credentials.email, password }, "PLATFORM");
  expect((await technical.call("get", "/auth/me")).body).toMatchObject({
    id: userId,
    platformRole: "DEVELOPER_ADMIN",
    context: "PLATFORM",
  });
  await client.login({ email: credentials.email, password });
  expect((await client.call("get", "/auth/me")).body.role).toBe("MEMBER");
});

test("duas trocas simultâneas não sobrescrevem uma senha já alterada", async () => {
  const { client, credentials } = await person();
  const passwords = [secret(), secret()];
  const responses = await Promise.all(
    passwords.map((password) =>
      client.fork().call("post", "/me/password", {
        currentPassword: credentials.password,
        password,
        passwordConfirmation: password,
      }),
    ),
  );
  expect(responses.filter((response) => response.status === 200)).toHaveLength(
    1,
  );
  const rejected = responses.find((response) => response.status !== 200)!;
  expect([401, 409]).toContain(rejected.status);
  for (let index = 0; index < passwords.length; index++) {
    expect(
      (
        await new HttpClient(app).call("post", "/auth/login", {
          email: credentials.email,
          password: passwords[index],
        })
      ).status,
    ).toBe(responses[index].status === 200 ? 200 : 401);
  }
});
