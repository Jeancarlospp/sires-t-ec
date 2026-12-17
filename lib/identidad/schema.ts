import { boolean, integer, pgSchema, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

export const identidadSchema = pgSchema("identidad");

/** Cuentas de estudiantes y del Ente. Contraseña solo como hash Argon2id con sal única (CTL-01). */
export const usuarios = identidadSchema.table("usuarios", {
  usuarioId: varchar("usuario_id", { length: 64 }).primaryKey(),
  rol: varchar("rol", { length: 16 }).notNull(),
  /** Cédula o pasaporte del estudiante; el Ente ingresa con su usuario. */
  identificacion: varchar("identificacion", { length: 20 }).unique(),
  nombres: varchar("nombres", { length: 120 }).notNull(),
  correo: varchar("correo", { length: 160 }).notNull(),
  hashContrasena: text("hash_contrasena").notNull(),
  permisos: text("permisos").array().notNull().default([]),
  activo: boolean("activo").notNull().default(true),
  /** CTL-02: fallos seguidos y bloqueo temporal. */
  intentosFallidos: integer("intentos_fallidos").notNull().default(0),
  bloqueadoHasta: timestamp("bloqueado_hasta", { withTimezone: true }),
});

/**
 * Sesiones del servidor (CTL-04). La cookie solo lleva el id firmado; aquí se decide si sigue
 * viva: se revoca al salir, vence por inactividad (RNF-05) y por tiempo máximo.
 */
export const sesiones = identidadSchema.table("sesiones", {
  id: uuid("id").primaryKey().defaultRandom(),
  usuarioId: varchar("usuario_id", { length: 64 }).notNull().references(() => usuarios.usuarioId),
  mfa: boolean("mfa").notNull().default(false),
  creadaEn: timestamp("creada_en", { withTimezone: true }).notNull().defaultNow(),
  ultimaActividad: timestamp("ultima_actividad", { withTimezone: true }).notNull().defaultNow(),
  expiraEn: timestamp("expira_en", { withTimezone: true }).notNull(),
  reautenticadoEn: timestamp("reautenticado_en", { withTimezone: true }),
  revocadaEn: timestamp("revocada_en", { withTimezone: true }),
});

/** Códigos de un solo uso (CTL-02, CTL-03, CTL-15). Solo se guarda su hash. */
export const codigosOtp = identidadSchema.table("codigos_otp", {
  id: uuid("id").primaryKey().defaultRandom(),
  sesionId: uuid("sesion_id").notNull().references(() => sesiones.id),
  proposito: varchar("proposito", { length: 16 }).notNull(),
  hashCodigo: varchar("hash_codigo", { length: 64 }).notNull(),
  intentos: integer("intentos").notNull().default(0),
  expiraEn: timestamp("expira_en", { withTimezone: true }).notNull(),
  usadoEn: timestamp("usado_en", { withTimezone: true }),
  creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
});
