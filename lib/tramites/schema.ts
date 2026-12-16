import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgSchema,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

// Esquema propio de Pablo: ningún otro módulo lee estas tablas, solo el puerto.
export const tramitesSchema = pgSchema("tramites");

export const tramiteTabla = tramitesSchema.table(
  "tramite",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    codigo: varchar("codigo", { length: 32 }).notNull().unique(),
    usuarioId: varchar("usuario_id", { length: 64 }).notNull(),
    estudianteId: varchar("estudiante_id", { length: 64 }).notNull(),
    carreraId: varchar("carrera_id", { length: 20 }).notNull(),
    estado: varchar("estado", { length: 32 }).notNull(),
    intentos: integer("intentos").notNull().default(1),
    aprobadoPor: varchar("aprobado_por", { length: 64 }),
    tomadoPor: varchar("tomado_por", { length: 64 }),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("tramite_usuario_idx").on(t.usuarioId),
    // RF-08: la bandeja se ordena por antigüedad.
    index("tramite_estado_creado_idx").on(t.estado, t.creadoEn),
    // RN-08: un solo trámite activo por estudiante y carrera.
    // Los estados finales se excluyen para permitir una solicitud nueva tras CERRADA.
    uniqueIndex("tramite_activo_unico")
      .on(t.estudianteId, t.carreraId)
      .where(sql`${t.estado} not in ('CERRADA', 'FINALIZADA')`),
  ],
);

export const documentoTabla = tramitesSchema.table(
  "documento",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tramiteId: uuid("tramite_id")
      .notNull()
      .references(() => tramiteTabla.id),
    tipo: varchar("tipo", { length: 64 }).notNull(),
    archivoId: uuid("archivo_id").notNull(),
    // Los metadatos vienen de archivos.guardar (Kenned); el contenido nunca se guarda aquí.
    sha256: varchar("sha256", { length: 64 }).notNull().default(""),
    nombre: varchar("nombre", { length: 255 }).notNull().default(""),
    mime: varchar("mime", { length: 128 }).notNull().default(""),
    bytes: integer("bytes").notNull().default(0),
    propietarioId: varchar("propietario_id", { length: 64 }).notNull(),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("documento_tramite_idx").on(t.tramiteId)],
);

export const historialTabla = tramitesSchema.table(
  "historial",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tramiteId: uuid("tramite_id")
      .notNull()
      .references(() => tramiteTabla.id),
    de: varchar("de", { length: 32 }),
    a: varchar("a", { length: 32 }).notNull(),
    actorId: varchar("actor_id", { length: 64 }),
    conMotivo: boolean("con_motivo").notNull().default(false),
    // RF-36 exige conservar el motivo de reanudar/cerrar. Se guarda en el expediente,
    // nunca en los `datos` de la bitácora de auditoría (CTL-22: solo identificadores).
    motivo: text("motivo"),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("historial_tramite_idx").on(t.tramiteId, t.creadoEn)],
);

export const checklistTabla = tramitesSchema.table(
  "checklist",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tramiteId: uuid("tramite_id")
      .notNull()
      .references(() => tramiteTabla.id),
    item: varchar("item", { length: 64 }).notNull(),
    conforme: boolean("conforme").notNull().default(false),
    verificadoPor: varchar("verificado_por", { length: 64 }),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("checklist_tramite_item").on(t.tramiteId, t.item)],
);

export const observacionTabla = tramitesSchema.table(
  "observacion",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tramiteId: uuid("tramite_id")
      .notNull()
      .references(() => tramiteTabla.id),
    documentoId: uuid("documento_id"),
    descripcion: text("descripcion").notNull(),
    respondida: boolean("respondida").notNull().default(false),
    respuesta: text("respuesta"),
    respondidoPor: varchar("respondido_por", { length: 64 }),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
    respondidoEn: timestamp("respondido_en", { withTimezone: true }),
  },
  (t) => [index("observacion_tramite_idx").on(t.tramiteId)],
);

/** Correlativo atómico para el código de trámido (RF-07: código único). */
export const contadorTabla = tramitesSchema.table("contador", {
  nombre: varchar("nombre", { length: 32 }).primaryKey(),
  valor: integer("valor").notNull().default(0),
});
