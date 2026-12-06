import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "dotenv";
import type { Dashboard } from "../src/lib/types.js";
import { root } from "./docker-shared.js";

const env = parse(readFileSync(path.join(root, ".env.docker.local")));
const port = process.env.APP_PORT || env.APP_PORT || "5174";
assert(/^\d+$/.test(port), "Porta local inválida.");
const origin = `http://localhost:${port}`;
const cookies = new Map<string, string>();
async function call<T = unknown>(
  route: string,
  method = "GET",
  body?: unknown,
  allowedOrigin = origin,
): Promise<{ response: Response; data: T; values: string[] }> {
  const token =
    method !== "GET"
      ? (await call<{ token: string }>("/auth/csrf")).data.token
      : undefined;
  const response = await fetch(`${origin}/api/v1${route}`, {
    method,
    headers: {
      Origin: allowedOrigin,
      Cookie: [...cookies.values()].join("; "),
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { "x-csrf-token": token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const values = response.headers.getSetCookie();
  for (const value of values) {
    const pair = value.split(";")[0];
    cookies.set(pair.split("=")[0], pair);
  }
  return { response, data: (await response.json()) as T, values };
}
try {
  assert.equal((await call("/health/ready")).response.status, 200);
  const page = await fetch(origin);
  assert.equal(page.status, 200);
  assert((await page.text()).includes('id="root"'));
  const account = JSON.parse(
    readFileSync(path.join(root, ".local", "access.json"), "utf8"),
  )[1];
  const login = await call("/auth/login", "POST", {
    email: account.email,
    password: account.password,
    context: "PORTAL",
  });
  assert.equal(login.response.status, 200, "Login da conta existente falhou.");
  for (const name of ["__Host-access=", "__Host-refresh="]) {
    const cookie = login.values.find((value) => value.startsWith(name));
    assert(
      cookie &&
        /; Secure/i.test(cookie) &&
        /; HttpOnly/i.test(cookie) &&
        /; Path=\//i.test(cookie) &&
        !/; Domain=/i.test(cookie),
    );
  }
  const home = await call<Dashboard>("/me/home");
  assert.equal(home.response.status, 200);
  assert(
    home.data.items.length > 0,
    "Os links restaurados não foram encontrados.",
  );
  assert.equal(
    home.data.sections.filter((s: { name: string }) => s.name === "Geral")
      .length,
    1,
  );
  assert.equal((await call("/auth/refresh", "POST")).response.status, 200);
  assert.equal(
    (await call("/auth/logout", "POST", undefined, "https://invalid.local"))
      .response.status,
    403,
  );
  assert.equal((await call("/auth/me")).response.status, 200);
  assert.equal((await call("/auth/logout", "POST")).response.status, 200);
  assert.equal((await call("/me/home")).response.status, 401);
  console.log(
    JSON.stringify({
      event: "docker.http-smoke.passed",
      origin,
      links: home.data.items.length,
      favorites: home.data.items.filter(
        (i: { favorite: boolean }) => i.favorite,
      ).length,
      sameOrigin: true,
      cookiesSecure: true,
      refresh: true,
      csrf: true,
      logout: true,
    }),
  );
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
