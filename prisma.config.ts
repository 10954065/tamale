import "dotenv/config";
import { defineConfig } from "prisma/config";

// process.env (not env()) so that `prisma generate` — run on install and before
// builds — works without a database. Migrate and seed commands still need it.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL ?? "",
  },
});
