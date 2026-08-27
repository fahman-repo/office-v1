import Database from "better-sqlite3";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const drizzleDir = resolve(__dirname, "../../drizzle");
const files = readdirSync(drizzleDir).filter((f) => f.endsWith(".sql")).sort();
const db = new Database(resolve(__dirname, "../../office.db"));
const insert = db.prepare(
  "INSERT OR IGNORE INTO __drizzle_migrations (hash, created_at) VALUES (?, ?)",
);
for (const f of files) {
  const sql = readFileSync(resolve(drizzleDir, f), "utf8");
  const hash = createHash("sha256").update(sql).digest("hex");
  const created = Math.floor(Date.now() / 1000);
  try {
    insert.run(hash, created);
    console.log("recorded", f);
  } catch (e) {
    console.log("skip", f, (e as Error).message);
  }
}
console.log(
  "migrations now:",
  db.prepare("SELECT id, hash, created_at FROM __drizzle_migrations").all(),
);
