import express from "express";
import path from "node:path";
import { existsSync } from "node:fs";
import { app } from "./app.js";
import { config, db } from "./config.js";
if (existsSync("dist/web/index.html")) {
  app.use(express.static(path.resolve("dist/web"), { index: false }));
  app.get("/{*path}", (_req, res) =>
    res.sendFile(path.resolve("dist/web/index.html")),
  );
}
const host = process.env.HOST || "127.0.0.1";
const server = app.listen(config.port, host, () =>
  console.log(`API em http://${host}:${config.port}`),
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => {
    server.close(() => {
      void db.$disconnect().then(() => process.exit(0));
    });
  });
