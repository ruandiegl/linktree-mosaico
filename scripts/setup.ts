import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
mkdirSync(".local", { recursive: true });
if (!existsSync(".env")) {
  const password = randomBytes(24).toString("hex");
  const env = `DATABASE_URL=postgresql://linktree:${password}@127.0.0.1:5440/linktree\nAPP_ORIGIN=http://localhost:5174\nPORT=4310\nNODE_ENV=development\n`;
  writeFileSync(".env", env, { mode: 0o600 });
  writeFileSync(
    ".local/database.json",
    JSON.stringify({ user: "linktree", password, port: 5440 }),
    { mode: 0o600 },
  );
}
if (!existsSync(".local/database.json"))
  throw new Error(
    "Use seu DATABASE_URL existente ou configure o banco local explicitamente.",
  );
JSON.parse(readFileSync(".local/database.json", "utf8"));
console.log(
  "Configuração local preparada. Execute npm run dev; banco, migrações e dados demonstrativos serão iniciados juntos.",
);
