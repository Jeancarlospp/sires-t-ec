import { pgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core";

// La entrega electrónica pertenece al esquema de emisión del plan.
const esquema = pgSchema("emision");

export const constanciasEntrega = esquema.table("entregas", {
  tramiteId: uuid("tramite_id").primaryKey(),
  documentoId: uuid("documento_id").notNull(),
  numeroRegistro: text("numero_registro").notNull(),
  fechaRegistro: text("fecha_registro").notNull(),
  habilitadaPor: text("habilitada_por").notNull(),
  habilitadaEn: timestamp("habilitada_en", { withTimezone: true }).notNull(),
  confirmadaPor: text("confirmada_por"),
  confirmadaEn: timestamp("confirmada_en", { withTimezone: true }),
});
