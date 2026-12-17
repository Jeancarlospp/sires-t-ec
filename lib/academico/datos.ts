// Expedientes ficticios del sistema académico simulado (plan 7.5). Amplían, sin cambiarlos, los
// estudiantes y carreras de lib/contracts/seed.ts con notas, horas y fecha de grado.
import { CARRERAS, ESTUDIANTES } from "@/lib/contracts/seed";
import type { Carrera, Expediente } from "./reglas";

const ASIGNATURAS: Record<string, string[]> = {
  SIS: ["Programación", "Bases de Datos", "Redes de Computadoras", "Seguridad de Software", "Trabajo de Titulación"],
  ADM: ["Contabilidad", "Administración Financiera", "Gestión del Talento Humano", "Marketing", "Trabajo de Titulación"],
};

const NOTAS: Record<string, number[]> = {
  "E-0001": [9.2, 8.8, 8.5, 9.4, 9.1],
  "E-0002": [8.1, 7.9, 8.4, 8.0, 8.6],
  "E-0003": [8.7, 9.0, 8.9, 8.3, 9.2],
  "E-0004": [7.8, 8.2, 8.0, 8.5, 8.9],
  "E-0005": [8.4, 8.1, 9.0, 8.8, 8.7],
  "E-0006": [9.5, 9.1, 9.3, 9.6, 9.4],
  "E-0007": [7.5, 7.9, 8.1, 7.7, 8.3],
};

/** A est.bruno le faltan prácticas (E2): es el motivo que anuncia el seed compartido. */
const HORAS_PRACTICAS: Record<string, number> = { "E-0002": 240 };

export const CARRERAS_DEMO: Carrera[] = CARRERAS.map((c) => ({
  ...c,
  horasPracticas: 400,
  horasServicio: 96,
  asignaturas: ASIGNATURAS[c.carreraId],
}));

export const EXPEDIENTES_DEMO: Expediente[] = ESTUDIANTES.map((e) => {
  const carrera = CARRERAS_DEMO.find((c) => c.carreraId === e.carreraId)!;
  const horasPracticas = HORAS_PRACTICAS[e.estudianteId] ?? carrera.horasPracticas;
  return {
    carrera,
    horasPracticas,
    horasServicio: carrera.horasServicio,
    fechaGrado: horasPracticas < carrera.horasPracticas ? null : "2026-11-20",
    calificaciones: carrera.asignaturas.map((asignatura, i) => ({
      asignatura,
      nota: NOTAS[e.estudianteId][i],
    })),
    estudiante: {
      estudianteId: e.estudianteId,
      usuarioId: e.usuarioId,
      cedula: e.cedula,
      nombres: e.nombres,
      apellidos: e.apellidos,
      correo: e.correo,
    },
  };
});
