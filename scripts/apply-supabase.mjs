import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const env = Object.fromEntries(
  readFileSync(resolve(root, ".env.local"), "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#") && line.includes("="))
    .map((line) => {
      const at = line.indexOf("=");
      return [line.slice(0, at), line.slice(at + 1)];
    }),
);
const sql = readFileSync(resolve(root, "supabase/schema.sql"), "utf8");
const url = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
const keys = [env.SUPABASE_SERVICE_ROLE_KEY, env.SUPABASE_SECRET_KEY].filter(Boolean);
const paths = ["/pg/query", "/pg-meta/default/query"];

let last = "no attempt";
for (const key of keys) {
  for (const path of paths) {
    const target = `${url}${path}`;
    try {
      const response = await fetch(target, {
        method: "POST",
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query: sql }),
      });
      const text = await response.text();
      last = `${response.status} ${path} ${text.slice(0, 300)}`;
      if (response.ok) {
        console.log(`schema applied via ${path}`);
        process.exit(0);
      }
    } catch (error) {
      last = `${path} ${error instanceof Error ? error.message : error}`;
    }
  }
}

const rest = await fetch(`${url}/rest/v1/players?select=id&limit=1`, {
  headers: {
    apikey: keys[0],
    Authorization: `Bearer ${keys[0]}`,
  },
});
if (rest.ok) {
  console.log("players table already exists");
  process.exit(0);
}

console.error(`could not apply schema: ${last}`);
console.error(`rest players: ${rest.status} ${await rest.text()}`);
process.exit(1);
