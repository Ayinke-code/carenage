import { execSync } from "node:child_process";
import { TEST_DATABASE_URL } from "./test-database";

// Crée la base de test si besoin et applique les migrations, une fois avant les tests
export default function setup() {
  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
  });
}
