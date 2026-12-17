// Reglas del sistema académico simulado, sin base de datos. Los requisitos se calculan a partir
// de las notas y las horas; no hay un campo "cumple" que alguien pueda activar a mano (RN-01).
import type { Estudiante, Requisitos } from "@/lib/contracts/puertos";

const NOTA_MINIMA = 7;

export interface Carrera {
  carreraId: string;
  nombre: string;
  titulo: string;
  horasPracticas: number;
  horasServicio: number;
  asignaturas: string[];
}

export interface Calificacion {
  asignatura: string;
  nota: number;
}

/** Situación de un estudiante en una carrera. */
export interface Expediente {
  estudiante: Omit<Estudiante, "carreras">;
  carrera: Carrera;
  horasPracticas: number;
  horasServicio: number;
  fechaGrado: string | null;
  calificaciones: Calificacion[];
}

export function evaluarRequisitos(
  e: Pick<Expediente, "carrera" | "horasPracticas" | "horasServicio" | "fechaGrado" | "calificaciones">,
): Requisitos {
  const pendientes: string[] = [];
  const notas = new Map(e.calificaciones.map((c) => [c.asignatura, c.nota]));
  for (const asignatura of e.carrera.asignaturas) {
    const nota = notas.get(asignatura);
    if (nota === undefined || nota < NOTA_MINIMA) pendientes.push(`Asignatura por aprobar: ${asignatura}`);
  }
  if (e.horasPracticas < e.carrera.horasPracticas) {
    pendientes.push(
      `Horas de prácticas preprofesionales (${e.horasPracticas} de ${e.carrera.horasPracticas})`,
    );
  }
  if (e.horasServicio < e.carrera.horasServicio) {
    pendientes.push(`Horas de servicio a la comunidad (${e.horasServicio} de ${e.carrera.horasServicio})`);
  }
  // Una carrera sin malla registrada tampoco se puede dar por cumplida.
  if (e.carrera.asignaturas.length === 0) pendientes.push("Malla curricular no disponible");
  // Sin fecha de grado no hay acta; solo se informa si es lo único que falta.
  if (pendientes.length === 0 && !e.fechaGrado) pendientes.push("Fecha de grado sin registrar");
  return { cumple: pendientes.length === 0, pendientes };
}

/** Promedio con dos decimales. */
export function promedioDe(calificaciones: Calificacion[]): number {
  if (calificaciones.length === 0) return 0;
  const centesimas = calificaciones.reduce((s, c) => s + Math.round(c.nota * 100), 0);
  return Math.round(centesimas / calificaciones.length) / 100;
}
