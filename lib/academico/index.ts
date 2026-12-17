// Sistema académico simulado (Andrea). Cumple `PuertoAcademico` sin cambiar su firma.
// Es la única fuente de nombre, cédula, carrera, notas y horas que van al título (CTL-07).
import type { MisCarreras } from "@/lib/api/tipos";
import { ErrorDominio } from "@/lib/contracts/errores";
import type { DatosActa, Estudiante, PuertoAcademico, Requisitos } from "@/lib/contracts/puertos";
import { evaluarRequisitos, promedioDe, type Calificacion, type Expediente } from "./reglas";
import { expedientesPorEstudiante, expedientesPorUsuario, listarCarreras } from "./repositorio";

/** Amplía el contrato con el detalle que exige el acta (RN-03); lib/emision/pdf.ts ya lo imprime. */
export interface DatosActaCompletos extends DatosActa {
  calificaciones: Calificacion[];
  practicas: { tipo: string; horas: number }[];
}

function exigirEstudiante(expedientes: Expediente[]): Expediente[] {
  if (expedientes.length === 0) {
    throw new ErrorDominio("RECURSO_NO_ENCONTRADO", "Estudiante no encontrado");
  }
  return expedientes;
}

async function expedienteDe(estudianteId: string, carreraId: string): Promise<Expediente | undefined> {
  const expedientes = exigirEstudiante(await expedientesPorEstudiante(estudianteId));
  return expedientes.find((e) => e.carrera.carreraId === carreraId);
}

/** Datos de la propia persona. La ruta pasa siempre el usuario de la sesión, nunca un parámetro. */
export async function misCarreras(usuarioId: string): Promise<MisCarreras> {
  const expedientes = exigirEstudiante(await expedientesPorUsuario(usuarioId));
  const { estudianteId, cedula, nombres, apellidos, correo } = expedientes[0].estudiante;
  return {
    estudiante: { estudianteId, cedula, nombres, apellidos, correo },
    carreras: expedientes.map((e) => ({
      carreraId: e.carrera.carreraId,
      nombre: e.carrera.nombre,
      titulo: e.carrera.titulo,
      ...evaluarRequisitos(e),
    })),
  };
}

export const academico = {
  async estudiante(usuarioId: string): Promise<Estudiante> {
    const expedientes = exigirEstudiante(await expedientesPorUsuario(usuarioId));
    return { ...expedientes[0].estudiante, carreras: expedientes.map((e) => e.carrera.carreraId) };
  },

  async requisitos(estudianteId: string, carreraId: string): Promise<Requisitos> {
    const expediente = await expedienteDe(estudianteId, carreraId);
    if (!expediente) {
      return { cumple: false, pendientes: ["El estudiante no pertenece a la carrera indicada"] };
    }
    return evaluarRequisitos(expediente);
  },

  async datosActa(estudianteId: string, carreraId: string): Promise<DatosActaCompletos> {
    const expediente = await expedienteDe(estudianteId, carreraId);
    if (!expediente) {
      throw new ErrorDominio("RECURSO_NO_ENCONTRADO", "Carrera no encontrada para el estudiante");
    }
    // RN-01: aunque el trámite llegue hasta aquí, no hay acta si faltan requisitos.
    const requisitos = evaluarRequisitos(expediente);
    if (!requisitos.cumple || !expediente.fechaGrado) {
      throw new ErrorDominio(
        "REQUISITOS_INCUMPLIDOS",
        `Requisitos pendientes: ${requisitos.pendientes.join("; ")}`,
      );
    }
    const { estudiante, carrera, calificaciones } = expediente;
    return {
      estudiante: {
        estudianteId: estudiante.estudianteId,
        cedula: estudiante.cedula,
        nombres: estudiante.nombres,
        apellidos: estudiante.apellidos,
      },
      carrera: { carreraId: carrera.carreraId, nombre: carrera.nombre },
      tituloOtorgado: carrera.titulo,
      fechaGrado: expediente.fechaGrado,
      promedio: promedioDe(calificaciones),
      calificaciones,
      practicas: [
        { tipo: "Prácticas preprofesionales", horas: expediente.horasPracticas },
        { tipo: "Servicio a la comunidad", horas: expediente.horasServicio },
      ],
    };
  },

  carreras: listarCarreras,
} satisfies PuertoAcademico;
