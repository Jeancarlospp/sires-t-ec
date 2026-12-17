// Módulo de trámites (Pablo). Reemplaza al stub de Fase 0 sin cambiar la firma
// del puerto `PuertoTramites`. Toda regla de estado pasa por `setEstado` (CTL-13).
import { and, eq, inArray, sql } from "drizzle-orm";
import { academico } from "@/lib/academico";
import { archivos } from "@/lib/archivos";
import { audit } from "@/lib/auditoria";
import { ErrorDominio } from "@/lib/contracts/errores";
import { esquemaId } from "@/lib/contracts/esquemas";
import { EVENTOS } from "@/lib/contracts/eventos";
import type { Permiso } from "@/lib/contracts/permisos";
import type {
  DatosVerificados,
  PuertoTramites,
  Sesion,
  Tramite,
  TramiteConciliar,
} from "@/lib/contracts/puertos";
import type { EstadoTramite } from "@/lib/contracts/tramite";
import { puedeTransicionar } from "@/lib/contracts/tramite";
import { db } from "@/lib/db";
import { notificaciones } from "@/lib/notificaciones";
import type { DocumentoEntrada } from "./esquemas";
import {
  ESTADOS_ACTIVOS,
  MAX_INTENTOS,
  checklistCompleto,
  codigoDe,
  estadoTrasReenvio,
  identificacionValida,
  intentosRestantes,
  observacionesRespondidas,
  puedeReenviar,
} from "./reglas";
import {
  checklistTabla,
  contadorTabla,
  documentoTabla,
  historialTabla,
  observacionTabla,
  tramiteTabla,
} from "./schema";

// ---------- Tipos internos (no alteran el contrato congelado) ----------

type FilaTramite = typeof tramiteTabla.$inferSelect;
type FilaDocumento = typeof documentoTabla.$inferSelect;
type FilaObservacion = typeof observacionTabla.$inferSelect;

export interface DocumentoResumen {
  id: string;
  tramiteId: string;
  tipo: string;
  archivoId: string;
  sha256: string;
  nombre: string;
  mime: string;
  bytes: number;
  creadoEn: string;
}

export interface ObservacionResumen {
  id: string;
  tramiteId: string;
  documentoId: string | null;
  descripcion: string;
  respondida: boolean;
  respuesta: string | null;
  creadoEn: string;
  respondidoEn: string | null;
}

export interface ChecklistResumen {
  item: string;
  conforme: boolean;
  verificadoPor: string | null;
  actualizadoEn: string;
}

export interface HistorialResumen {
  id: string;
  de: string | null;
  a: string;
  actorId: string | null;
  conMotivo: boolean;
  /** Motivo operativo de reanudar/cerrar (RF-36). No se copia a la bitácora de auditoría. */
  motivo: string | null;
  creadoEn: string;
}

export interface TramiteDetalle extends Tramite {
  tomadoPor: string | null;
  documentos: DocumentoResumen[];
  observaciones: ObservacionResumen[];
  checklist: ChecklistResumen[];
  historial: HistorialResumen[];
  estudiante: {
    estudianteId: string;
    nombres: string;
    apellidos: string;
    correo: string;
    carreraId: string;
  };
  intentosRestantes: number;
}

export interface TramiteBandeja extends Tramite {
  tomadoPor: string | null;
  estudiante: { nombres: string; apellidos: string; carreraId: string };
  observacionesPendientes: number;
}

interface DocumentoGuardado {
  tipo: string;
  archivoId: string;
  sha256: string;
  nombre: string;
  mime: string;
  bytes: number;
}

// ---------- Utilidades ----------

function aTramite(f: FilaTramite): Tramite {
  return {
    id: f.id,
    codigo: f.codigo,
    usuarioId: f.usuarioId,
    estudianteId: f.estudianteId,
    carreraId: f.carreraId,
    estado: f.estado as EstadoTramite,
    intentos: f.intentos,
    aprobadoPor: f.aprobadoPor,
    creadoEn: f.creadoEn.toISOString(),
    actualizadoEn: f.actualizadoEn.toISOString(),
  };
}

function aDocumento(f: FilaDocumento): DocumentoResumen {
  return {
    id: f.id,
    tramiteId: f.tramiteId,
    tipo: f.tipo,
    archivoId: f.archivoId,
    sha256: f.sha256,
    nombre: f.nombre,
    mime: f.mime,
    bytes: f.bytes,
    creadoEn: f.creadoEn.toISOString(),
  };
}

function aObservacion(f: FilaObservacion): ObservacionResumen {
  return {
    id: f.id,
    tramiteId: f.tramiteId,
    documentoId: f.documentoId,
    descripcion: f.descripcion,
    respondida: f.respondida,
    respuesta: f.respuesta,
    creadoEn: f.creadoEn.toISOString(),
    respondidoEn: f.respondidoEn?.toISOString() ?? null,
  };
}

async function obtenerFila(id: string): Promise<FilaTramite> {
  // Un id mal formado no debe convertirse en un error SQL (CTL-05).
  if (!esquemaId.safeParse(id).success) {
    throw new ErrorDominio("RECURSO_NO_ENCONTRADO", "Trámite no encontrado");
  }
  const [fila] = await db
    .select()
    .from(tramiteTabla)
    .where(eq(tramiteTabla.id, id))
    .limit(1);
  if (!fila) throw new ErrorDominio("RECURSO_NO_ENCONTRADO", "Trámite no encontrado");
  return fila;
}

async function documentosDe(tramiteId: string): Promise<DocumentoResumen[]> {
  const filas = await db
    .select()
    .from(documentoTabla)
    .where(eq(documentoTabla.tramiteId, tramiteId))
    .orderBy(documentoTabla.creadoEn);
  return filas.map(aDocumento);
}

async function observacionesDe(tramiteId: string): Promise<ObservacionResumen[]> {
  const filas = await db
    .select()
    .from(observacionTabla)
    .where(eq(observacionTabla.tramiteId, tramiteId))
    .orderBy(observacionTabla.creadoEn);
  return filas.map(aObservacion);
}

async function checklistDe(tramiteId: string): Promise<ChecklistResumen[]> {
  const filas = await db
    .select()
    .from(checklistTabla)
    .where(eq(checklistTabla.tramiteId, tramiteId))
    .orderBy(checklistTabla.item);
  return filas.map((f) => ({
    item: f.item,
    conforme: f.conforme,
    verificadoPor: f.verificadoPor,
    actualizadoEn: f.actualizadoEn.toISOString(),
  }));
}

async function historialDe(tramiteId: string): Promise<HistorialResumen[]> {
  const filas = await db
    .select()
    .from(historialTabla)
    .where(eq(historialTabla.tramiteId, tramiteId))
    .orderBy(historialTabla.creadoEn);
  return filas.map((f) => ({
    id: f.id,
    de: f.de,
    a: f.a,
    actorId: f.actorId,
    conMotivo: f.conMotivo,
    motivo: f.motivo,
    creadoEn: f.creadoEn.toISOString(),
  }));
}

async function detalle(id: string): Promise<TramiteDetalle> {
  const fila = await obtenerFila(id);
  const [documentos, observaciones, checklist, historial, est] = await Promise.all([
    documentosDe(id),
    observacionesDe(id),
    checklistDe(id),
    historialDe(id),
    academico.estudiante(fila.usuarioId),
  ]);
  return {
    ...aTramite(fila),
    tomadoPor: fila.tomadoPor,
    documentos,
    observaciones,
    checklist,
    historial,
    estudiante: {
      estudianteId: est.estudianteId,
      nombres: est.nombres,
      apellidos: est.apellidos,
      correo: est.correo,
      carreraId: fila.carreraId,
    },
    intentosRestantes: intentosRestantes(fila.intentos),
  };
}

function esConflictoUnico(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const e = error as { code?: unknown; cause?: { code?: unknown } };
  return e.code === "23505" || e.cause?.code === "23505";
}

/** UPDATE ... RETURNING atómico: dos solicitudes nunca comparten correlativo (RF-07). */
async function siguienteCorrelativo(): Promise<number> {
  const [fila] = await db
    .insert(contadorTabla)
    .values({ nombre: "codigo", valor: 1 })
    .onConflictDoUpdate({
      target: contadorTabla.nombre,
      set: { valor: sql`${contadorTabla.valor} + 1` },
    })
    .returning({ valor: contadorTabla.valor });
  return fila?.valor ?? 1;
}

// ---------- Cambio de estado: único punto del módulo (CTL-13) ----------

export async function setEstado(
  id: string,
  nuevoEstado: EstadoTramite,
  actorId: string,
  motivo?: string,
  origen = "tramites",
): Promise<Tramite> {
  const fila = await obtenerFila(id);
  const de = fila.estado as EstadoTramite;
  if (!puedeTransicionar(de, nuevoEstado)) {
    await audit.emit({
      tramiteId: id,
      tipo: EVENTOS.TRANSICION_INVALIDA,
      actorId,
      resultado: "rechazado",
      origen,
      datos: { de, a: nuevoEstado },
    });
    throw new ErrorDominio("TRANSICION_INVALIDA", `No se puede pasar de ${de} a ${nuevoEstado}`);
  }

  // CTL-13: el UPDATE solo aplica si el estado sigue siendo `de`. Sin esta condición, dos
  // solicitudes simultáneas (dos aprobaciones, o aprobar y observar a la vez) pasarían ambas
  // la comprobación de arriba y dejarían dos transiciones y dos eventos para el mismo cambio.
  // El cambio de estado y su fila de historial se guardan juntos o no se guarda ninguno.
  const actualizada = await db.transaction(async (tx) => {
    const [fila] = await tx
      .update(tramiteTabla)
      .set({
        estado: nuevoEstado,
        actualizadoEn: new Date(),
        ...(nuevoEstado === "APROBADA" ? { aprobadoPor: actorId } : {}),
      })
      .where(and(eq(tramiteTabla.id, id), eq(tramiteTabla.estado, de)))
      .returning();
    if (!fila) return null;
    await tx.insert(historialTabla).values({
      tramiteId: id,
      de,
      a: nuevoEstado,
      actorId,
      conMotivo: Boolean(motivo),
      motivo: motivo ?? null,
    });
    return fila;
  });

  if (!actualizada) {
    await audit.emit({
      tramiteId: id,
      tipo: EVENTOS.TRANSICION_INVALIDA,
      actorId,
      resultado: "rechazado",
      origen,
      datos: { de, a: nuevoEstado, concurrente: true },
    });
    throw new ErrorDominio(
      "TRANSICION_INVALIDA",
      "El trámite cambió mientras se procesaba la solicitud. Recarga e inténtalo de nuevo",
    );
  }

  // Convención: todo cambio de estado (incluida la creación) deja ESTADO_CAMBIADO.
  // El motivo es texto libre: solo se guarda `conMotivo` en la bitácora (CTL-22).
  await audit.emit({
    tramiteId: id,
    tipo: EVENTOS.ESTADO_CAMBIADO,
    actorId,
    resultado: "ok",
    origen,
    datos: { de, a: nuevoEstado, conMotivo: Boolean(motivo) },
  });

  return aTramite(actualizada);
}

// ---------- Solicitud ----------

async function insertarSolicitud(params: {
  usuarioId: string;
  carreraId: string;
  documentos: DocumentoGuardado[];
  actorId: string;
  origen: string;
}): Promise<TramiteDetalle> {
  const est = await academico.estudiante(params.usuarioId);
  const req = await academico.requisitos(est.estudianteId, params.carreraId);
  if (!req.cumple) {
    throw new ErrorDominio(
      "REQUISITOS_INCUMPLIDOS",
      `Requisitos pendientes: ${req.pendientes.join("; ")}`,
    );
  }

  // RN-08: se comprueba aquí y se garantiza con el índice único parcial de la tabla.
  const activos = await db
    .select({ id: tramiteTabla.id })
    .from(tramiteTabla)
    .where(
      and(
        eq(tramiteTabla.estudianteId, est.estudianteId),
        eq(tramiteTabla.carreraId, params.carreraId),
        inArray(tramiteTabla.estado, [...ESTADOS_ACTIVOS]),
      ),
    )
    .limit(1);
  if (activos.length > 0) {
    throw new ErrorDominio(
      "TRAMITE_ACTIVO_EXISTENTE",
      "Ya existe un trámite activo para esta carrera",
    );
  }

  const correlativo = await siguienteCorrelativo();
  let tramite: FilaTramite;
  try {
    tramite = await db.transaction(async (tx) => {
      const [insertado] = await tx
        .insert(tramiteTabla)
        .values({
          codigo: codigoDe(correlativo),
          usuarioId: params.usuarioId,
          estudianteId: est.estudianteId,
          carreraId: params.carreraId,
          estado: "ENVIADA",
          intentos: 1,
          aprobadoPor: null,
        })
        .returning();
      // RF-25: la creación también aparece en el historial que ve el estudiante.
      await tx.insert(historialTabla).values({
        tramiteId: insertado.id,
        de: null,
        a: "ENVIADA",
        actorId: params.actorId,
        conMotivo: false,
        motivo: null,
      });
      for (const doc of params.documentos) {
        await tx.insert(documentoTabla).values({
          tramiteId: insertado.id,
          tipo: doc.tipo,
          archivoId: doc.archivoId,
          sha256: doc.sha256,
          nombre: doc.nombre,
          mime: doc.mime,
          bytes: doc.bytes,
          propietarioId: params.usuarioId,
        });
      }
      return insertado;
    });
  } catch (error) {
    if (esConflictoUnico(error)) {
      throw new ErrorDominio(
        "TRAMITE_ACTIVO_EXISTENTE",
        "Ya existe un trámite activo para esta carrera",
      );
    }
    throw error;
  }

  // La creación también es un cambio de estado y se anota en la bitácora.
  await audit.emit({
    tramiteId: tramite.id,
    tipo: EVENTOS.ESTADO_CAMBIADO,
    actorId: params.actorId,
    resultado: "ok",
    origen: params.origen,
    datos: { de: null, a: "ENVIADA" },
  });
  for (const doc of params.documentos) {
    await audit.emit({
      tramiteId: tramite.id,
      tipo: EVENTOS.DOCUMENTO_CARGADO,
      actorId: params.actorId,
      resultado: "ok",
      origen: params.origen,
      datos: { archivoId: doc.archivoId, tipo: doc.tipo },
    });
  }
  await notificaciones.enviar({
    usuarioId: params.usuarioId,
    tipo: "tramite.enviado",
    tramiteId: tramite.id,
  });

  return detalle(tramite.id);
}

/** Flujo completo de la ruta POST /api/tramites: guarda archivos y crea el trámite. */
export async function crearSolicitud(params: {
  usuarioId: string;
  carreraId: string;
  documentos: DocumentoEntrada[];
  actorId: string;
  origen: string;
}): Promise<TramiteDetalle> {
  const guardados: DocumentoGuardado[] = [];
  for (const doc of params.documentos) {
    const archivo = await archivos.guardar({
      contenido: Buffer.from(doc.contenidoBase64, "base64"),
      nombre: doc.nombre,
      mime: doc.mime,
      propietarioId: params.usuarioId,
    });
    guardados.push({
      tipo: doc.tipo,
      archivoId: archivo.archivoId,
      sha256: archivo.sha256,
      nombre: archivo.nombre,
      mime: archivo.mime,
      bytes: archivo.bytes,
    });
  }
  return insertarSolicitud({
    usuarioId: params.usuarioId,
    carreraId: params.carreraId,
    documentos: guardados,
    actorId: params.actorId,
    origen: params.origen,
  });
}

// ---------- Bandeja, consultas y verificaciones ----------

export async function listarMis(usuarioId: string): Promise<Tramite[]> {
  const filas = await db
    .select()
    .from(tramiteTabla)
    .where(eq(tramiteTabla.usuarioId, usuarioId))
    .orderBy(sql`${tramiteTabla.creadoEn} desc`)
    .limit(100);
  return filas.map(aTramite);
}

export async function listarBandeja(filtro: {
  estado?: EstadoTramite;
  carreraId?: string;
  codigo?: string;
} = {}): Promise<TramiteBandeja[]> {
  const condiciones = [];
  if (filtro.estado) condiciones.push(eq(tramiteTabla.estado, filtro.estado));
  if (filtro.carreraId) condiciones.push(eq(tramiteTabla.carreraId, filtro.carreraId));
  if (filtro.codigo) {
    condiciones.push(sql`${tramiteTabla.codigo} ilike ${`%${filtro.codigo}%`}`);
  }
  const filas = await db
    .select()
    .from(tramiteTabla)
    .where(condiciones.length > 0 ? and(...condiciones) : undefined)
    // RF-08: la bandeja se ordena por antigüedad (la más vieja primero).
    .orderBy(tramiteTabla.creadoEn)
    .limit(100);

  return Promise.all(
    filas.map(async (f) => {
      const [est, obs] = await Promise.all([
        academico.estudiante(f.usuarioId),
        db
          .select({ id: observacionTabla.id })
          .from(observacionTabla)
          .where(
            and(eq(observacionTabla.tramiteId, f.id), eq(observacionTabla.respondida, false)),
          ),
      ]);
      return {
        ...aTramite(f),
        tomadoPor: f.tomadoPor,
        estudiante: {
          nombres: est.nombres,
          apellidos: est.apellidos,
          carreraId: f.carreraId,
        },
        observacionesPendientes: obs.length,
      };
    }),
  );
}

/**
 * RF-02 / CTL-06: el titular ve solo lo suyo; el Ente debe tener permiso.
 * El rechazo también deja rastro en la bitácora.
 */
export async function verificarAcceso(
  sesion: Sesion,
  tramite: Tramite,
  origen: string,
  permisos: Permiso[] = [],
): Promise<void> {
  const permitido =
    sesion.rol === "ENTE"
      ? permisos.some((p) => sesion.permisos.includes(p))
      : tramite.usuarioId === sesion.usuarioId;
  if (!permitido) {
    await audit.emit({
      tramiteId: tramite.id,
      tipo: EVENTOS.ACCESO_DENEGADO,
      actorId: sesion.usuarioId,
      resultado: "rechazado",
      origen,
      datos: { rol: sesion.rol },
    });
    throw new ErrorDominio("ACCESO_DENEGADO", "No tienes acceso a este trámite");
  }
}

/** Detalle sin evento de consulta (para el titular). */
export async function obtenerDetalle(id: string): Promise<TramiteDetalle> {
  return detalle(id);
}

/** RF-06: documentos adicionales, siempre guardados por archivos.guardar (CTL-21). */
export async function agregarDocumentos(
  id: string,
  documentos: DocumentoEntrada[],
  actorId: string,
  origen: string,
): Promise<TramiteDetalle> {
  const fila = await obtenerFila(id);
  for (const doc of documentos) {
    const guardado = await archivos.guardar({
      contenido: Buffer.from(doc.contenidoBase64, "base64"),
      nombre: doc.nombre,
      mime: doc.mime,
      propietarioId: fila.usuarioId,
    });
    await db.insert(documentoTabla).values({
      tramiteId: id,
      tipo: doc.tipo,
      archivoId: guardado.archivoId,
      sha256: guardado.sha256,
      nombre: guardado.nombre,
      mime: guardado.mime,
      bytes: guardado.bytes,
      propietarioId: fila.usuarioId,
    });
    await audit.emit({
      tramiteId: id,
      tipo: EVENTOS.DOCUMENTO_CARGADO,
      actorId,
      resultado: "ok",
      origen,
      datos: { archivoId: guardado.archivoId, tipo: doc.tipo },
    });
  }
  return detalle(id);
}

/** CTL-20: cada consulta del Ente a un expediente queda a nombre de quien la hace. */
export async function consultarExpediente(
  id: string,
  actorId: string,
  origen: string,
): Promise<TramiteDetalle> {
  await audit.emit({
    tramiteId: id,
    tipo: EVENTOS.EXPEDIENTE_CONSULTADO,
    actorId,
    resultado: "ok",
    origen,
    datos: { accion: "consultar" },
  });
  return detalle(id);
}

export async function descargarDocumento(
  tramiteId: string,
  documentoId: string,
  actorId: string,
  origen: string,
): Promise<{ contenido: Buffer; nombre: string; mime: string }> {
  const [doc] = await db
    .select()
    .from(documentoTabla)
    .where(
      and(eq(documentoTabla.id, documentoId), eq(documentoTabla.tramiteId, tramiteId)),
    )
    .limit(1);
  if (!doc) throw new ErrorDominio("RECURSO_NO_ENCONTRADO", "Documento no encontrado");

  const archivo = await archivos.leer(doc.archivoId);
  await audit.emit({
    tramiteId,
    tipo: EVENTOS.ARCHIVO_DESCARGADO,
    actorId,
    resultado: "ok",
    origen,
    datos: { documentoId: doc.id, archivoId: doc.archivoId },
  });
  return {
    contenido: archivo.contenido,
    nombre: doc.nombre || archivo.nombre,
    mime: doc.mime || archivo.mime,
  };
}

export async function tomar(
  id: string,
  actorId: string,
  origen: string,
): Promise<Tramite> {
  const fila = await obtenerFila(id);
  // P2 del flujo: recibir la solicitud e iniciar la revisión. Es la única
  // forma de pasar de ENVIADA a EN_VERIFICACION (CTL-13).
  if (fila.estado === "ENVIADA") {
    await setEstado(id, "EN_VERIFICACION", actorId, undefined, origen);
  }
  const [actualizado] = await db
    .update(tramiteTabla)
    .set({ tomadoPor: actorId, actualizadoEn: new Date() })
    .where(eq(tramiteTabla.id, id))
    .returning();
  await audit.emit({
    tramiteId: id,
    tipo: EVENTOS.EXPEDIENTE_CONSULTADO,
    actorId,
    resultado: "ok",
    origen,
    datos: { accion: "tomar" },
  });
  return aTramite(actualizado);
}

export async function guardarChecklist(
  id: string,
  items: { item: string; conforme: boolean }[],
  cedula: string | undefined,
  actorId: string,
  origen: string,
): Promise<TramiteDetalle> {
  await obtenerFila(id);
  if (cedula !== undefined && !identificacionValida(cedula)) {
    throw new ErrorDominio(
      "IDENTIFICACION_INVALIDA",
      "El número de identificación no es válido",
    );
  }
  for (const item of items) {
    await db
      .insert(checklistTabla)
      .values({
        tramiteId: id,
        item: item.item,
        conforme: item.conforme,
        verificadoPor: actorId,
        actualizadoEn: new Date(),
      })
      .onConflictDoUpdate({
        target: [checklistTabla.tramiteId, checklistTabla.item],
        set: {
          conforme: item.conforme,
          verificadoPor: actorId,
          actualizadoEn: new Date(),
        },
      });
  }
  await audit.emit({
    tramiteId: id,
    tipo: EVENTOS.EXPEDIENTE_CONSULTADO,
    actorId,
    resultado: "ok",
    origen,
    datos: { accion: "checklist", items: items.length, identificacion: cedula !== undefined },
  });
  return detalle(id);
}

// ---------- Observaciones, aprobación y subsanación ----------

export async function registrarObservacion(
  id: string,
  entrada: { documentoId?: string; descripcion: string },
  actorId: string,
  origen: string,
): Promise<TramiteDetalle> {
  const fila = await obtenerFila(id);
  if (fila.estado !== "EN_VERIFICACION") {
    throw new ErrorDominio(
      "TRANSICION_INVALIDA",
      "Solo se pueden registrar observaciones durante la verificación",
    );
  }
  if (entrada.documentoId) {
    const [doc] = await db
      .select({ id: documentoTabla.id })
      .from(documentoTabla)
      .where(
        and(eq(documentoTabla.id, entrada.documentoId), eq(documentoTabla.tramiteId, id)),
      )
      .limit(1);
    if (!doc) throw new ErrorDominio("RECURSO_NO_ENCONTRADO", "Documento no encontrado");
  }

  const [obs] = await db
    .insert(observacionTabla)
    .values({
      tramiteId: id,
      documentoId: entrada.documentoId ?? null,
      descripcion: entrada.descripcion,
    })
    .returning();

  await setEstado(id, "OBSERVADA", actorId, undefined, origen);
  // La descripción es texto libre: no se copia a la bitácora (CTL-22).
  await audit.emit({
    tramiteId: id,
    tipo: EVENTOS.OBSERVACION_REGISTRADA,
    actorId,
    resultado: "ok",
    origen,
    datos: {
      observacionId: obs.id,
      documentoId: entrada.documentoId ?? null,
    },
  });
  await notificaciones.enviar({
    usuarioId: fila.usuarioId,
    tipo: "tramite.observado",
    tramiteId: id,
  });
  return detalle(id);
}

export async function aprobar(
  id: string,
  actorId: string,
  origen: string,
): Promise<TramiteDetalle> {
  const fila = await obtenerFila(id);
  if (fila.estado !== "EN_VERIFICACION") {
    throw new ErrorDominio("TRANSICION_INVALIDA", "El trámite no está en verificación");
  }
  const [chk, obs] = await Promise.all([checklistDe(id), observacionesDe(id)]);
  if (!checklistCompleto(chk)) {
    throw new ErrorDominio(
      "CHECKLIST_INCOMPLETO",
      "Hay ítems de la lista de control pendientes o no conformes",
    );
  }
  if (!observacionesRespondidas(obs)) {
    throw new ErrorDominio(
      "OBSERVACIONES_PENDIENTES",
      "Existen observaciones sin responder",
    );
  }

  await setEstado(id, "APROBADA", actorId, undefined, origen);
  await notificaciones.enviar({
    usuarioId: fila.usuarioId,
    tipo: "tramite.aprobado",
    tramiteId: id,
  });
  return detalle(id);
}

export async function reenviar(
  id: string,
  respuestas: {
    observacionId: string;
    respuesta: string;
    documento?: DocumentoEntrada;
  }[],
  actorId: string,
  origen: string,
): Promise<TramiteDetalle> {
  const fila = await obtenerFila(id);
  if (!puedeReenviar(fila.estado as EstadoTramite)) {
    throw new ErrorDominio(
      "TRANSICION_INVALIDA",
      "El trámite debe estar observado para reenviarlo",
    );
  }
  if (fila.intentos >= MAX_INTENTOS) {
    throw new ErrorDominio("INTENTOS_AGOTADOS", "Ya se agotaron los 5 intentos de subsanación");
  }

  const observaciones = await observacionesDe(id);
  const respondidas = new Map(respuestas.map((r) => [r.observacionId, r]));
  const pendientes = observaciones.filter((o) => !o.respondida);
  if (pendientes.some((o) => !respondidas.has(o.id))) {
    throw new ErrorDominio(
      "OBSERVACIONES_PENDIENTES",
      "Debe responder todas las observaciones antes de reenviar",
    );
  }
  if (respuestas.some((r) => !observaciones.some((o) => o.id === r.observacionId))) {
    throw new ErrorDominio("RECURSO_NO_ENCONTRADO", "Observación no encontrada en este trámite");
  }

  for (const r of respuestas) {
    if (r.documento) {
      const guardado = await archivos.guardar({
        contenido: Buffer.from(r.documento.contenidoBase64, "base64"),
        nombre: r.documento.nombre,
        mime: r.documento.mime,
        propietarioId: fila.usuarioId,
      });
      await db.insert(documentoTabla).values({
        tramiteId: id,
        tipo: r.documento.tipo,
        archivoId: guardado.archivoId,
        sha256: guardado.sha256,
        nombre: guardado.nombre,
        mime: guardado.mime,
        bytes: guardado.bytes,
        propietarioId: fila.usuarioId,
      });
      await audit.emit({
        tramiteId: id,
        tipo: EVENTOS.DOCUMENTO_CARGADO,
        actorId,
        resultado: "ok",
        origen,
        datos: { archivoId: guardado.archivoId, tipo: r.documento.tipo },
      });
    }
    await db
      .update(observacionTabla)
      .set({
        respondida: true,
        respuesta: r.respuesta,
        respondidoPor: actorId,
        respondidoEn: new Date(),
      })
      .where(eq(observacionTabla.id, r.observacionId));
  }

  const intentos = fila.intentos + 1;
  await db
    .update(tramiteTabla)
    .set({ intentos, actualizadoEn: new Date() })
    .where(eq(tramiteTabla.id, id));

  // RF-35: el quinto intento termina en atención presencial. Se hacen las dos
  // transiciones legales (OBSERVADA -> EN_VERIFICACION -> ATENCION_PRESENCIAL),
  // cada una con su evento ESTADO_CAMBIADO.
  await setEstado(id, "EN_VERIFICACION", actorId, undefined, origen);
  if (estadoTrasReenvio(intentos) === "ATENCION_PRESENCIAL") {
    await setEstado(id, "ATENCION_PRESENCIAL", actorId, undefined, origen);
  }

  await notificaciones.enviar({
    usuarioId: fila.usuarioId,
    tipo: "tramite.reenviado",
    tramiteId: id,
  });
  return detalle(id);
}

/** RF-36: reanudar o cerrar desde atención presencial, siempre con motivo. */
export async function resolverAtencion(
  id: string,
  accion: "reanudar" | "cerrar",
  motivo: string,
  actorId: string,
  origen: string,
): Promise<TramiteDetalle> {
  const fila = await obtenerFila(id);
  if (fila.estado !== "ATENCION_PRESENCIAL") {
    throw new ErrorDominio(
      "TRANSICION_INVALIDA",
      "El trámite no está en atención presencial",
    );
  }
  const destino: EstadoTramite = accion === "reanudar" ? "EN_VERIFICACION" : "CERRADA";
  // Al reanudar no se habilitan más reenvíos: `intentos` ya está en 5.
  await setEstado(id, destino, actorId, motivo, origen);
  await notificaciones.enviar({
    usuarioId: fila.usuarioId,
    tipo: `tramite.${accion}`,
    tramiteId: id,
  });
  return detalle(id);
}

// ---------- Puerto congelado ----------

export const tramites: PuertoTramites = {
  async crear(datos, actorId) {
    return insertarSolicitud({
      usuarioId: datos.usuarioId,
      carreraId: datos.carreraId,
      documentos: datos.documentos.map((d) => ({
        ...d,
        sha256: "",
        nombre: "",
        mime: "",
        bytes: 0,
      })),
      actorId,
      origen: "puerto",
    });
  },

  async get(id) {
    return aTramite(await obtenerFila(id));
  },

  async setEstado(id, estado, actorId, motivo) {
    return setEstado(id, estado, actorId, motivo);
  },

  async datosVerificados(id: string): Promise<DatosVerificados> {
    const fila = await obtenerFila(id);
    return {
      tramiteId: fila.id,
      estudianteId: fila.estudianteId,
      carreraId: fila.carreraId,
      verificadoPor: fila.aprobadoPor,
    };
  },

  async aprobadoPor(id: string): Promise<string | null> {
    return (await obtenerFila(id)).aprobadoPor;
  },

  async listarParaConciliar(): Promise<TramiteConciliar[]> {
    const filas = await db
      .select({
        id: tramiteTabla.id,
        estado: tramiteTabla.estado,
        aprobadoPor: tramiteTabla.aprobadoPor,
      })
      .from(tramiteTabla);
    return filas.map((f) => ({
      tramiteId: f.id,
      estado: f.estado as EstadoTramite,
      aprobadoPor: f.aprobadoPor,
    }));
  },
};
