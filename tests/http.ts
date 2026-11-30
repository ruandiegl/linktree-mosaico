import request from "supertest";
import type { Express } from "express";
export class HttpClient {
  private cookies = new Map<string, string>();
  constructor(
    private app: Express,
    private origin = "http://localhost:5174",
  ) {}
  async call(
    method: string,
    path: string,
    body?: unknown,
    extra: Record<string, string> = {},
  ) {
    const mutation = !["get", "head"].includes(method);
    const token = mutation
      ? (await this.call("get", "/auth/csrf")).body.token
      : undefined;
    const agent = request(this.app) as any;
    let operation = agent[method](`/api/v1${path}`)
      .set("Cookie", [...this.cookies.values()].join("; "))
      .set("Origin", this.origin);
    if (token) operation = operation.set("X-CSRF-Token", token);
    for (const [key, value] of Object.entries(extra))
      operation = operation.set(key, value);
    const response = await operation.send(body);
    for (const cookie of response.headers["set-cookie"] || []) {
      const value = cookie.split(";")[0];
      this.cookies.set(value.split("=")[0], value);
    }
    return response;
  }
  async login(
    account: { email: string; password: string },
    context = "PORTAL",
  ) {
    const response = await this.call("post", "/auth/login", {
      ...account,
      context,
    });
    if (response.status !== 200)
      throw new Error(
        `Login de teste falhou: ${response.status} ${response.body.error?.code}`,
      );
  }
  async upload(
    buffer: Buffer,
    purpose = "PERSONAL_BACKGROUND",
    contentType = "image/png",
  ) {
    const token = (await this.call("get", "/auth/csrf")).body.token;
    return request(this.app)
      .post("/api/v1/assets")
      .set("Cookie", [...this.cookies.values()].join("; "))
      .set("Origin", this.origin)
      .set("X-CSRF-Token", token)
      .field("purpose", purpose)
      .attach("file", buffer, { filename: "fixture.png", contentType });
  }
  fork() {
    const client = new HttpClient(this.app, this.origin);
    client.cookies = new Map(this.cookies);
    return client;
  }
}
