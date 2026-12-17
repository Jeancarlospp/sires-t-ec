// Mocks del frontend: responden solo mientras la ruta real no existe (ver conRespaldo en
// lib/api/cliente.ts) y solo con NEXT_PUBLIC_USE_MOCKS=true. En cuanto el módulo de su dueño
// llega a main, la ruta real responde y estos mocks dejan de usarse sin cambiar ninguna página.
// La sesión siempre es la real: los mocks reciben el usuario ya autenticado por el servidor.
import { ErrorApi } from "@/lib/api/cliente";
import type { DocumentoEmitido, MisCarreras, Notificacion, Tramite } from "@/lib/api/tipos";
import { CARRERAS, ESTUDIANTES } from "@/lib/contracts/seed";

export const mocks = {
  misCarreras(usuarioId: string): MisCarreras {
    const e = ESTUDIANTES.find((x) => x.usuarioId === usuarioId);
    if (!e) throw new ErrorApi("ACCESO_DENEGADO", "Solo un estudiante tiene carreras", 403);
    const carrera = CARRERAS.find((c) => c.carreraId === e.carreraId);
    return {
      estudiante: {
        estudianteId: e.estudianteId,
        cedula: e.cedula,
        nombres: e.nombres,
        apellidos: e.apellidos,
        correo: e.correo,
      },
      carreras: carrera
        ? [{ ...carrera, cumple: e.pendientes.length === 0, pendientes: [...e.pendientes] }]
        : [],
    };
  },

  /** Un aviso por trámite con su estado actual, mientras no exista el módulo de notificaciones. */
  notificaciones(tramites: Tramite[]): Notificacion[] {
    return tramites.map((t) => ({
      id: `${t.id}-${t.estado}`,
      tipo: `estado.${t.estado}`,
      tramiteId: t.id,
      creadaEn: t.actualizadoEn,
      leida: false,
    }));
  },

  /** Sin módulo de emisión no hay documentos emitidos. */
  documentosEmitidos(): DocumentoEmitido[] {
    return [];
  },
};
