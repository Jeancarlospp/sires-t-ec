// STUB de Fase 0: datos fijos en memoria. Lo reemplaza Andrea en su rama; la firma del puerto no cambia.
import { ErrorDominio } from "@/lib/contracts/errores";
import type { DatosActa, Estudiante, PuertoAcademico, Requisitos } from "@/lib/contracts/puertos";
import { CARRERAS, ESTUDIANTES } from "@/lib/contracts/seed";
import type { EstudianteSeed } from "@/lib/contracts/seed";

function buscar(estudianteId: string): EstudianteSeed {
  const e = ESTUDIANTES.find((x) => x.estudianteId === estudianteId);
  if (!e) throw new ErrorDominio("RECURSO_NO_ENCONTRADO", "Estudiante no encontrado");
  return e;
}

export const academico: PuertoAcademico = {
  async estudiante(usuarioId: string): Promise<Estudiante> {
    const e = ESTUDIANTES.find((x) => x.usuarioId === usuarioId);
    if (!e) throw new ErrorDominio("RECURSO_NO_ENCONTRADO", "Estudiante no encontrado");
    return {
      estudianteId: e.estudianteId,
      usuarioId: e.usuarioId,
      cedula: e.cedula,
      nombres: e.nombres,
      apellidos: e.apellidos,
      correo: e.correo,
      carreras: [e.carreraId],
    };
  },

  async requisitos(estudianteId: string, carreraId: string): Promise<Requisitos> {
    const e = buscar(estudianteId);
    if (e.carreraId !== carreraId) {
      return { cumple: false, pendientes: ["El estudiante no pertenece a la carrera indicada"] };
    }
    return { cumple: e.pendientes.length === 0, pendientes: [...e.pendientes] };
  },

  async datosActa(estudianteId: string, carreraId: string): Promise<DatosActa> {
    const e = buscar(estudianteId);
    const c = CARRERAS.find((x) => x.carreraId === carreraId);
    if (!c || e.carreraId !== carreraId) {
      throw new ErrorDominio("RECURSO_NO_ENCONTRADO", "Carrera no encontrada para el estudiante");
    }
    return {
      estudiante: {
        estudianteId: e.estudianteId,
        cedula: e.cedula,
        nombres: e.nombres,
        apellidos: e.apellidos,
      },
      carrera: { carreraId: c.carreraId, nombre: c.nombre },
      tituloOtorgado: c.titulo,
      fechaGrado: "2026-11-20",
      promedio: 8.75,
    };
  },

  async carreras() {
    return CARRERAS.map((c) => ({ carreraId: c.carreraId, nombre: c.nombre, titulo: c.titulo }));
  },
};
