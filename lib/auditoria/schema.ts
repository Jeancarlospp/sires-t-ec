import { index, integer, pgSchema, text } from "drizzle-orm/pg-core";

export const auditoriaSchema = pgSchema("auditoria");

// Bitácora encadenada (CTL-19). Solo se agregan filas: el trigger de
// sql/01-bitacora-inmutable.sql bloquea UPDATE, DELETE y TRUNCATE.
export const eventos = auditoriaSchema.table(
  "eventos",
  {
    secuencia: integer("secuencia").primaryKey(),
    tramiteId: text("tramite_id"),
    tipo: text("tipo").notNull(),
    actorId: text("actor_id"),
    resultado: text("resultado").notNull(),
    origen: text("origen").notNull(),
    // texto y no jsonb: jsonb reordena claves y cambiaría el hash
    datos: text("datos").notNull(),
    // texto ISO y no timestamp, por la misma razón (precisión de fechas)
    creadoEn: text("creado_en").notNull(),
    prevHash: text("prev_hash").notNull(),
    hash: text("hash").notNull().unique(),
  },
  (t) => [index("eventos_tramite_idx").on(t.tramiteId)],
);
