import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

const urlBaseDatos =
  process.env.DATABASE_URL ?? "postgres://sires:sires@localhost:5434/sires";

// El cliente se guarda en globalThis para que sobreviva al recargado en caliente.
// postgres-js no se conecta hasta la primera consulta, así que importar este
// módulo (por ejemplo durante `next build`) no abre ninguna conexión.
const global_ = globalThis as unknown as { __siresSql?: postgres.Sql };

export const sql: postgres.Sql =
  global_.__siresSql ?? (global_.__siresSql = postgres(urlBaseDatos));

export const db = drizzle(sql);
