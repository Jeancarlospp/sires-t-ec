// Datos ficticios del sistema académico simulado (plan 7.5). Se puede ejecutar varias veces.
import { db } from "@/lib/db";
import { CARRERAS_DEMO, EXPEDIENTES_DEMO } from "./datos";
import { cifrarPersonales } from "./personales";
import {
  asignaturaTabla,
  calificacionTabla,
  carreraTabla,
  estudianteTabla,
  matriculaTabla,
} from "./schema";

export async function seed(): Promise<void> {
  await db.transaction(async (tx) => {
    for (const { asignaturas, ...carrera } of CARRERAS_DEMO) {
      await tx.insert(carreraTabla).values(carrera).onConflictDoNothing();
      await tx
        .insert(asignaturaTabla)
        .values(asignaturas.map((nombre, orden) => ({ carreraId: carrera.carreraId, nombre, orden })))
        .onConflictDoNothing();
    }
    for (const e of EXPEDIENTES_DEMO) {
      const { estudianteId, usuarioId, ...personales } = e.estudiante;
      const { carreraId } = e.carrera;
      await tx
        .insert(estudianteTabla)
        .values({ estudianteId, usuarioId, datosCifrados: cifrarPersonales(estudianteId, personales) })
        .onConflictDoNothing();
      await tx
        .insert(matriculaTabla)
        .values({
          estudianteId,
          carreraId,
          horasPracticas: e.horasPracticas,
          horasServicio: e.horasServicio,
          fechaGrado: e.fechaGrado,
        })
        .onConflictDoNothing();
      await tx
        .insert(calificacionTabla)
        .values(e.calificaciones.map((c) => ({ estudianteId, carreraId, ...c })))
        .onConflictDoNothing();
    }
  });
}
