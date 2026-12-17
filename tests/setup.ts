import { TEST_DATABASE_URL } from "./test-database";

// Exécuté avant chaque fichier de test : Prisma se connecte à la base de test
process.env.DATABASE_URL = TEST_DATABASE_URL;
