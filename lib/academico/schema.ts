import { sql } from "drizzle-orm";
import { check, date, integer, numeric, pgSchema, primaryKey, text, varchar } from "drizzle-orm/pg-core";

// Esquema propio de Andrea: ningún otro módulo lee estas tablas, solo el puerto `academico`.
export const academicoSchema = pgSchema("academico");

export const carreraTabla = academicoSchema.table("carrera", {
  carreraId: varchar("carrera_id", { length: 20 }).primaryKey(),
  nombre: varchar("nombre", { length: 160 }).notNull(),
  titulo: varchar("titulo", { length: 200 }).notNull(),
  horasPracticas: integer("horas_practicas").notNull(),
  horasServicio: integer("horas_servicio").notNull(),
});

export const estudianteTabla = academicoSchema.table("estudiante", {
  estudianteId: varchar("estudiante_id", { length: 64 }).primaryKey(),
  usuarioId: varchar("usuario_id", { length: 64 }).notNull().unique(),
  // RNF-02: cédula, nombres, apellidos y correo van cifrados con `cripto` (ver personales.ts).
  // Una copia de la base no permite leerlos.
  datosCifrados: text("datos_cifrados").notNull(),
});

/** Una fila por carrera que cursa el estudiante. `fechaGrado` es null hasta que se gradúa. */
export const matriculaTabla = academicoSchema.table(
  "matricula",
  {
    estudianteId: varchar("estudiante_id", { length: 64 })
      .notNull()
      .references(() => estudianteTabla.estudianteId),
    carreraId: varchar("carrera_id", { length: 20 })
      .notNull()
      .references(() => carreraTabla.carreraId),
    horasPracticas: integer("horas_practicas").notNull().default(0),
    horasServicio: integer("horas_servicio").notNull().default(0),
    fechaGrado: date("fecha_grado", { mode: "string" }),
  },
  (t) => [
    primaryKey({ columns: [t.estudianteId, t.carreraId] }),
    check("matricula_horas_validas", sql`${t.horasPracticas} >= 0 and ${t.horasServicio} >= 0`),
  ],
);

export const asignaturaTabla = academicoSchema.table(
  "asignatura",
  {
    carreraId: varchar("carrera_id", { length: 20 })
      .notNull()
      .references(() => carreraTabla.carreraId),
    nombre: varchar("nombre", { length: 120 }).notNull(),
    orden: integer("orden").notNull(),
  },
  (t) => [primaryKey({ columns: [t.carreraId, t.nombre] })],
);

export const calificacionTabla = academicoSchema.table(
  "calificacion",
  {
    estudianteId: varchar("estudiante_id", { length: 64 })
      .notNull()
      .references(() => estudianteTabla.estudianteId),
    carreraId: varchar("carrera_id", { length: 20 }).notNull(),
    asignatura: varchar("asignatura", { length: 120 }).notNull(),
    nota: numeric("nota", { precision: 4, scale: 2, mode: "number" }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.estudianteId, t.carreraId, t.asignatura] }),
    check("calificacion_nota_valida", sql`${t.nota} >= 0 and ${t.nota} <= 10`),
  ],
);
