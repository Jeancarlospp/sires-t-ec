import { index, pgSchema, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

// Esquema propio de Andrea: ningún otro módulo lee estas tablas, solo el puerto `notificaciones`.
export const notificacionesSchema = pgSchema("notificaciones");

/** Aviso en la aplicación. Solo identificadores y tipo: ni nombres, ni correo, ni texto (RF-26). */
export const avisoTabla = notificacionesSchema.table(
  "aviso",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    usuarioId: varchar("usuario_id", { length: 64 }).notNull(),
    tramiteId: uuid("tramite_id").notNull(),
    tipo: varchar("tipo", { length: 64 }).notNull(),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
    leidoEn: timestamp("leido_en", { withTimezone: true }),
    /** null si el correo no salió: permite detectar avisos que solo llegaron a la aplicación. */
    correoEnviadoEn: timestamp("correo_enviado_en", { withTimezone: true }),
  },
  (t) => [index("aviso_usuario_idx").on(t.usuarioId, t.creadoEn)],
);
