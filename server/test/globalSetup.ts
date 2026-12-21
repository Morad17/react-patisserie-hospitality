import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { parse } from "dotenv";

export default function setup() {
  const testUrl = process.env.DATABASE_URL;
  const devUrl = parse(readFileSync(".env", "utf8")).DATABASE_URL;

  if (!testUrl || testUrl === devUrl) {
    throw new Error(
      "Set DATABASE_URL in server/.env.test to your test database",
    );
  }

  execSync("npx prisma migrate reset --force", { stdio: "inherit" });
  execSync("npx prisma db seed", { stdio: "inherit" });
}
