import { sql } from "drizzle-orm";
import {
  boolean, check, customType, integer, pgSchema, text, timestamp, unique, uuid,
} from "drizzle-orm/pg-core";

export const emisionSchema = pgSchema("emision");

export const correlativoTitulos = emisionSchema.table("correlativo_titulos", {
  serie: text("serie").primaryKey(),
  ultimo: integer("ultimo").notNull(),
});

export const expedientesEmision = emisionSchema.table("expedientes", {
  tramiteId: uuid("tramite_id").primaryKey(),
  numeroTitulo: text("numero_titulo").notNull().unique(),
});

export const documentosEmision = emisionSchema.table("documentos", {
  id: uuid("id").defaultRandom().primaryKey(),
  tramiteId: uuid("tramite_id").notNull().references(() => expedientesEmision.tramiteId),
  tipo: text("tipo", { enum: ["ACTA", "TITULO"] }).notNull(),
  version: integer("version").notNull().default(1),
  archivoId: uuid("archivo_id").notNull().unique(),
  sha256: text("sha256").notNull(),
}, (t) => [
  unique().on(t.tramiteId, t.tipo, t.version),
  check("documento_tipo_valido", sql`${t.tipo} IN ('ACTA', 'TITULO')`),
  check("documento_version_positiva", sql`${t.version} > 0`),
  check("documento_sha256_valido", sql`${t.sha256} ~ '^[0-9a-f]{64}$'`),
]);

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });

export const certificadosFirma = emisionSchema.table("certificados", {
  id: uuid("id").defaultRandom().primaryKey(),
  usuarioId: text("usuario_id").notNull().unique(),
  clavePrivadaCifrada: bytea("clave_privada_cifrada").notNull(),
  clavePublica: text("clave_publica").notNull(),
  vigenteDesde: timestamp("vigente_desde", { withTimezone: true }).notNull(),
  vigenteHasta: timestamp("vigente_hasta", { withTimezone: true }).notNull(),
  revocado: boolean("revocado").notNull().default(false),
}, (t) => [
  check("certificado_fechas_validas", sql`${t.vigenteDesde} < ${t.vigenteHasta}`),
]);

export const firmasEmision = emisionSchema.table("firmas", {
  documentoId: uuid("documento_id").primaryKey().references(() => documentosEmision.id),
  certificadoId: uuid("certificado_id").notNull().references(() => certificadosFirma.id),
  firmadoPor: text("firmado_por").notNull(),
  jws: text("jws").notNull(),
  firmadoEn: timestamp("firmado_en", { withTimezone: true }).notNull(),
});
