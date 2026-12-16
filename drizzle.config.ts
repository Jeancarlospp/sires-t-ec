import { defineConfig } from "drizzle-kit";

// Carga .env si existe (en CI o en Docker las variables vienen del entorno)
try {
  process.loadEnvFile();
} catch {
  // sin .env: se usan las variables del entorno o el respaldo de abajo
}

export default defineConfig({
  schema: "./lib/*/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  // Sin schemaFilter, drizzle-kit solo gestiona el esquema public
  schemaFilter: [
    "identidad",
    "academico",
    "tramites",
    "emision",
    "sniese",
    "notificaciones",
    "auditoria",
  ],
  dbCredentials: {
    url:
      process.env.DATABASE_URL ?? "postgres://sires:sires@localhost:5434/sires",
  },
});
