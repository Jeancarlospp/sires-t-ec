// STUB de Fase 0: datos fijos en memoria. Lo reemplaza Pablo en su rama; la firma del puerto no cambia.
import { randomUUID } from "node:crypto";
import { academico } from "@/lib/academico";
import { audit } from "@/lib/auditoria";
import { ErrorDominio } from "@/lib/contracts/errores";
import { EVENTOS } from "@/lib/contracts/eventos";
import type {
  DatosVerificados,
  NuevoTramite,
  PuertoTramites,
  Tramite,
  TramiteConciliar,
} from "@/lib/contracts/puertos";
import { TRAMITES_INICIALES } from "@/lib/contracts/seed";
import { esActivo, puedeTransicionar } from "@/lib/contracts/tramite";
import type { EstadoTramite } from "@/lib/contracts/tramite";

interface EstadoTramites {
  tramites: Map<string, Tramite>;
}

function cargarInicial(): EstadoTramites {
  const ahora = new Date().toISOString();
  const tramites = new Map<string, Tramite>();
  for (const t of TRAMITES_INICIALES) {
    tramites.set(t.id, {
      id: t.id,
      codigo: t.codigo,
      usuarioId: t.usuarioId,
      estudianteId: t.estudianteId,
      carreraId: t.carreraId,
      estado: t.estado,
      intentos: t.intentos,
      aprobadoPor: t.aprobadoPor,
      creadoEn: ahora,
      actualizadoEn: ahora,
    });
  }
  return { tramites };
}

const g = globalThis as unknown as { __sires_tramites?: EstadoTramites };
const estado: EstadoTramites = (g.__sires_tramites ??= cargarInicial());

function obtener(id: string): Tramite {
  const t = estado.tramites.get(id);
  if (!t) throw new ErrorDominio("RECURSO_NO_ENCONTRADO", "Trámite no encontrado");
  return t;
}

export const tramites: PuertoTramites = {
  async crear(datos: NuevoTramite, actorId: string): Promise<Tramite> {
    const est = await academico.estudiante(datos.usuarioId);
    const req = await academico.requisitos(est.estudianteId, datos.carreraId);
    if (!req.cumple) {
      throw new ErrorDominio("REQUISITOS_INCUMPLIDOS", "El estudiante no cumple los requisitos de la carrera");
    }
    for (const t of estado.tramites.values()) {
      if (t.estudianteId === est.estudianteId && t.carreraId === datos.carreraId && esActivo(t.estado)) {
        throw new ErrorDominio("TRAMITE_ACTIVO_EXISTENTE", "Ya existe un trámite activo para esta carrera");
      }
    }
    const ahora = new Date().toISOString();
    const siguiente = estado.tramites.size + 1;
    const nuevo: Tramite = {
      id: randomUUID(),
      codigo: `SIR-2026-${String(siguiente).padStart(6, "0")}`,
      usuarioId: datos.usuarioId,
      estudianteId: est.estudianteId,
      carreraId: datos.carreraId,
      estado: "ENVIADA",
      intentos: 1,
      aprobadoPor: null,
      creadoEn: ahora,
      actualizadoEn: ahora,
    };
    estado.tramites.set(nuevo.id, nuevo);
    await audit.emit({
      tramiteId: nuevo.id,
      tipo: EVENTOS.ESTADO_CAMBIADO,
      actorId,
      resultado: "ok",
      origen: "stub",
      datos: { de: null, a: "ENVIADA" },
    });
    return { ...nuevo };
  },

  async get(id: string): Promise<Tramite> {
    return { ...obtener(id) };
  },

  async setEstado(id: string, nuevoEstado: EstadoTramite, actorId: string, motivo?: string): Promise<Tramite> {
    const t = obtener(id);
    const de = t.estado;
    if (!puedeTransicionar(de, nuevoEstado)) {
      await audit.emit({
        tramiteId: id,
        tipo: EVENTOS.TRANSICION_INVALIDA,
        actorId,
        resultado: "rechazado",
        origen: "stub",
        datos: { de, a: nuevoEstado },
      });
      throw new ErrorDominio("TRANSICION_INVALIDA", `No se puede pasar de ${de} a ${nuevoEstado}`);
    }
    t.estado = nuevoEstado;
    t.actualizadoEn = new Date().toISOString();
    if (nuevoEstado === "APROBADA") t.aprobadoPor = actorId;
    await audit.emit({
      tramiteId: id,
      tipo: EVENTOS.ESTADO_CAMBIADO,
      actorId,
      resultado: "ok",
      origen: "stub",
      // El motivo es texto libre y puede traer datos personales: no va a la bitácora (CTL-22).
      datos: { de, a: nuevoEstado, conMotivo: Boolean(motivo) },
    });
    return { ...t };
  },

  async datosVerificados(id: string): Promise<DatosVerificados> {
    const t = obtener(id);
    return {
      tramiteId: t.id,
      estudianteId: t.estudianteId,
      carreraId: t.carreraId,
      verificadoPor: t.aprobadoPor,
    };
  },

  async aprobadoPor(id: string): Promise<string | null> {
    return obtener(id).aprobadoPor;
  },

  async listarParaConciliar(): Promise<TramiteConciliar[]> {
    return [...estado.tramites.values()].map((t) => ({
      tramiteId: t.id,
      estado: t.estado,
      aprobadoPor: t.aprobadoPor,
    }));
  },
};
