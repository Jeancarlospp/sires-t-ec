// Acceso a las tablas del sistema académico simulado. Solo lectura: la aplicación nunca
// modifica datos académicos (RF-05); los carga el seed.
import { and, asc, eq } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { CARRERAS_DEMO, EXPEDIENTES_DEMO } from "./datos";
import { descifrarPersonales } from "./personales";
import type { Carrera, Expediente } from "./reglas";
import {
  asignaturaTabla,
  calificacionTabla,
  carreraTabla,
  estudianteTabla,
  matriculaTabla,
} from "./schema";

/**
 * Mismo criterio que lib/emision/demo.ts: sin base configurada (por ejemplo `pnpm test` sin .env)
 * responden los datos ficticios. En producción nunca: si falta la base, falla.
 */
const enMemoria = () => process.env.NODE_ENV !== "production" && !process.env.DATABASE_URL;

async function asignaturasDe(carreraId: string): Promise<string[]> {
  const filas = await db
    .select({ nombre: asignaturaTabla.nombre })
    .from(asignaturaTabla)
    .where(eq(asignaturaTabla.carreraId, carreraId))
    .orderBy(asc(asignaturaTabla.orden));
  return filas.map((f) => f.nombre);
}

async function buscar(filtro: SQL): Promise<Expediente[]> {
  const filas = await db
    .select()
    .from(matriculaTabla)
    .innerJoin(estudianteTabla, eq(estudianteTabla.estudianteId, matriculaTabla.estudianteId))
    .innerJoin(carreraTabla, eq(carreraTabla.carreraId, matriculaTabla.carreraId))
    .where(filtro)
    .orderBy(asc(matriculaTabla.carreraId));

  return Promise.all(
    filas.map(async ({ matricula, estudiante, carrera }): Promise<Expediente> => {
      const [asignaturas, notas] = await Promise.all([
        asignaturasDe(carrera.carreraId),
        db
          .select({ asignatura: calificacionTabla.asignatura, nota: calificacionTabla.nota })
          .from(calificacionTabla)
          .where(
            and(
              eq(calificacionTabla.estudianteId, estudiante.estudianteId),
              eq(calificacionTabla.carreraId, carrera.carreraId),
            ),
          ),
      ]);
      const orden = (asignatura: string) => asignaturas.indexOf(asignatura);
      return {
        estudiante: {
          estudianteId: estudiante.estudianteId,
          usuarioId: estudiante.usuarioId,
          ...descifrarPersonales(estudiante.estudianteId, estudiante.datosCifrados),
        },
        carrera: { ...carrera, asignaturas },
        horasPracticas: matricula.horasPracticas,
        horasServicio: matricula.horasServicio,
        fechaGrado: matricula.fechaGrado,
        calificaciones: notas.sort((a, b) => orden(a.asignatura) - orden(b.asignatura)),
      };
    }),
  );
}

export async function expedientesPorUsuario(usuarioId: string): Promise<Expediente[]> {
  if (enMemoria()) return EXPEDIENTES_DEMO.filter((e) => e.estudiante.usuarioId === usuarioId);
  return buscar(eq(estudianteTabla.usuarioId, usuarioId));
}

export async function expedientesPorEstudiante(estudianteId: string): Promise<Expediente[]> {
  if (enMemoria()) return EXPEDIENTES_DEMO.filter((e) => e.estudiante.estudianteId === estudianteId);
  return buscar(eq(estudianteTabla.estudianteId, estudianteId));
}

export async function listarCarreras(): Promise<Pick<Carrera, "carreraId" | "nombre" | "titulo">[]> {
  if (enMemoria()) {
    return CARRERAS_DEMO.map(({ carreraId, nombre, titulo }) => ({ carreraId, nombre, titulo }));
  }
  return db
    .select({ carreraId: carreraTabla.carreraId, nombre: carreraTabla.nombre, titulo: carreraTabla.titulo })
    .from(carreraTabla)
    .orderBy(asc(carreraTabla.carreraId));
}
