import { bigint, integer, jsonb, pgSchema, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

export const snieseSchema = pgSchema("sniese");

/**
 * Lado de la universidad: cada remisión al SNIESE con su constancia (RF-18), su respuesta (RF-19)
 * y una clave de idempotencia para que un reintento no duplique el registro (RNF-20).
 */
export const envios = snieseSchema.table("envios", {
  id: uuid("id").primaryKey().defaultRandom(),
  tramiteId: uuid("tramite_id").notNull(),
  claveIdempotencia: varchar("clave_idempotencia", { length: 80 }).notNull().unique(),
  /** PENDIENTE (en cola), REGISTRADO u OBSERVADO. */
  estado: varchar("estado", { length: 16 }).notNull(),
  datos: jsonb("datos").notNull(),
  respuesta: jsonb("respuesta"),
  intentos: integer("intentos").notNull().default(0),
  remitidoPor: varchar("remitido_por", { length: 64 }).notNull(),
  creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
});

/** Lado del SNIESE (simulado, RF-37): el registro oficial, uno por título (unique). */
export const registros = snieseSchema.table("registros", {
  numeroRegistro: varchar("numero_registro", { length: 40 }).primaryKey(),
  tramiteId: uuid("tramite_id").notNull().unique(),
  numeroTitulo: varchar("numero_titulo", { length: 40 }).notNull().unique(),
  sha256Titulo: varchar("sha256_titulo", { length: 64 }).notNull().unique(),
  titular: varchar("titular", { length: 200 }).notNull(),
  tituloOtorgado: varchar("titulo_otorgado", { length: 200 }).notNull(),
  carrera: varchar("carrera", { length: 200 }).notNull(),
  institucion: varchar("institucion", { length: 200 }).notNull(),
  fechaGrado: varchar("fecha_grado", { length: 10 }).notNull(),
  fechaRegistro: varchar("fecha_registro", { length: 10 }).notNull(),
  envioId: uuid("envio_id").notNull(),
});

/** CTL-19: huella de la bitácora tal como la recibió el SNIESE en cada remisión. */
export const huellasRecibidas = snieseSchema.table("huellas_recibidas", {
  id: uuid("id").primaryKey().defaultRandom(),
  envioId: uuid("envio_id").notNull().unique(),
  secuencia: bigint("secuencia", { mode: "number" }).notNull(),
  hash: varchar("hash", { length: 64 }).notNull(),
  recibidaEn: timestamp("recibida_en", { withTimezone: true }).notNull().defaultNow(),
});

/** Modo del simulador (registrar, observar, caido). Una sola fila. */
export const simulador = snieseSchema.table("simulador", {
  id: integer("id").primaryKey(),
  modo: varchar("modo", { length: 16 }).notNull(),
  motivoObservacion: text("motivo_observacion"),
  actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
});

/** Correlativo de los números de registro. */
export const contador = snieseSchema.table("contador", {
  nombre: varchar("nombre", { length: 32 }).primaryKey(),
  valor: integer("valor").notNull(),
});
