import { afterAll, expect, test } from "vitest";
import { app } from "../server/app.js";
import { db } from "../server/config.js";
import { HttpClient } from "./http.js";

afterAll(async () => {
  await db.$disconnect();
});

test("analytics começa desativado, exige autorização explícita e permite retirada", async () => {
  const visitor = new HttpClient(app);
  const policy = (await visitor.call("get", "/public/cookie-policy")).body;
  expect(
    (await visitor.call("get", "/cookie-preferences")).body.analytics,
  ).toBe(false);
  const allowed = await visitor.call("post", "/cookie-preferences", {
    policyVersion: policy.version,
    action: "ACCEPTED",
    analytics: true,
  });
  expect(allowed.status).toBe(200);
  expect((await visitor.call("get", "/cookie-preferences")).body).toMatchObject(
    {
      necessary: true,
      optional: true,
      analytics: true,
      recorded: true,
    },
  );
  expect(
    (
      await visitor.call("post", "/cookie-preferences", {
        policyVersion: policy.version,
        action: "WITHDRAWN",
        analytics: false,
      })
    ).status,
  ).toBe(200);
  expect((await visitor.call("get", "/cookie-preferences")).body).toMatchObject(
    {
      necessary: true,
      optional: false,
      analytics: false,
      recorded: true,
    },
  );
});

test("recusa, ciência da política e recibo adulterado não autorizam estatísticas", async () => {
  const policy = (
    await new HttpClient(app).call("get", "/public/cookie-policy")
  ).body;
  for (const action of ["ACKNOWLEDGED", "REJECTED"]) {
    const visitor = new HttpClient(app);
    expect(
      (
        await visitor.call("post", "/cookie-preferences", {
          policyVersion: policy.version,
          action,
        })
      ).status,
    ).toBe(200);
    expect(
      (await visitor.call("get", "/cookie-preferences")).body,
    ).toMatchObject({ recorded: true, analytics: false });
    expect(
      (
        await visitor.call("post", "/cookie-preferences", {
          policyVersion: policy.version,
          action,
          analytics: true,
        })
      ).status,
    ).toBe(400);
  }
  const visitor = new HttpClient(app);
  expect(
    (
      await visitor.call("post", "/cookie-preferences", {
        policyVersion: policy.version - 1,
        action: "ACCEPTED",
        analytics: true,
      })
    ).status,
  ).toBe(409);
  expect(
    (
      await visitor.call("get", "/cookie-preferences", undefined, {
        Cookie: "__Host-cookie-preferences=forged.invalid",
      })
    ).body,
  ).toMatchObject({ recorded: false, analytics: false });
});

test("uma nova política invalida inclusive uma autorização anterior de analytics", async () => {
  const visitor = new HttpClient(app);
  const policy = (await visitor.call("get", "/public/cookie-policy")).body;
  await visitor.call("post", "/cookie-preferences", {
    policyVersion: policy.version,
    action: "ACCEPTED",
    analytics: true,
  });
  const org = await db.organization.findFirstOrThrow({
    orderBy: { createdAt: "asc" },
  });
  try {
    await db.organization.update({
      where: { id: org.id },
      data: { cookiePolicyVersion: { increment: 1 } },
    });
    expect(
      (await visitor.call("get", "/cookie-preferences")).body,
    ).toMatchObject({ recorded: false, analytics: false });
  } finally {
    await db.organization.update({
      where: { id: org.id },
      data: { cookiePolicyVersion: org.cookiePolicyVersion },
    });
  }
});
