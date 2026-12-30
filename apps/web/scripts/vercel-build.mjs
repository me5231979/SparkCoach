// Vercel build: migrate only on production so a preview cannot change another environment's schema.
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const env = process.env.VERCEL_ENV;
const migrate = !env || env === "production";

if (migrate) {
  const m = spawnSync("npm", ["run", "migrate", "-w", "@spark/db"], { cwd: root, stdio: "inherit" });
  if (m.status) process.exit(m.status ?? 1);
} else {
  console.log(`migrate: skipped for VERCEL_ENV=${env}`);
}

const b = spawnSync("npx", ["next", "build"], { cwd: join(root, "apps/web"), stdio: "inherit" });
process.exit(b.status ?? 1);
