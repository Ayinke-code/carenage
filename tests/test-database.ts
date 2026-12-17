// Les tests effacent les données : ils utilisent donc une base à part.
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgresql://postgres:postgres@localhost:5433/carenage_test";

if (!new URL(TEST_DATABASE_URL).pathname.endsWith("_test")) {
  throw new Error("TEST_DATABASE_URL doit viser une base dont le nom finit par _test.");
}
