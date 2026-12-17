// Registro en el SNIESE (RF-17 a RF-21, RF-37). La universidad remite y guarda constancia; el
// simulador del SNIESE responde según su modo. Todo pasa por este módulo para poder cambiar el
// simulador por el servicio real sin tocar la lógica de negocio (RNF-23).
import { and, count, desc, eq, inArray, sql } from "drizzle-orm";
import { academico } from "@/lib/academico";
import { audit } from "@/lib/auditoria";
import { ErrorDominio } from "@/lib/contracts/errores";
import { EVENTOS } from "@/lib/contracts/eventos";
import { hoy } from "@/lib/contracts/fecha";
import type {
  EstadoSniese,
  HuellaRecibida,
  PuertoSniese,
  RegistroConciliar,
} from "@/lib/contracts/puertos";
import { db } from "@/lib/db";
import { emision } from "@/lib/emision";
import { notificaciones } from "@/lib/notificaciones";
import { tramites } from "@/lib/tramites";
import {
  camposFaltantes,
  claveIdempotencia,
  type DatosRemision,
  esSha256,
  fechaIso,
  INSTITUCION,
  type ModoSimulador,
  MOTIVO_OBSERVACION_POR_DEFECTO,
  numeroRegistro,
} from "./reglas";
import { contador, envios, huellasRecibidas, registros, simulador } from "./schema";

export type { ModoSimulador } from "./reglas";

type EstadoEnvio = "PENDIENTE" | "REGISTRADO" | "OBSERVADO";

async function prepararDatos(tramiteId: string): Promise<DatosRemision> {
  const tramite = await tramites.get(tramiteId);
  const titulo = (await emision.documentosDe(tramiteId)).find((d) => d.tipo === "TITULO");
  const acta = await academico.datosActa(tramite.estudianteId, tramite.carreraId);
  const huella = await audit.huellaActual();
  return {
    tramiteId,
    numeroTitulo: titulo?.numero ?? null,
    sha256Titulo: titulo?.sha256 ?? null,
    tituloFirmado: !!titulo?.firmado,
    titular: `${acta.estudiante.nombres} ${acta.estudiante.apellidos}`.trim(),
    identificacion: acta.estudiante.cedula,
    tituloOtorgado: acta.tituloOtorgado,
    carrera: acta.carrera.nombre,
    fechaGrado: acta.fechaGrado,
    institucion: INSTITUCION,
    huella: huella ? { secuencia: huella.secuencia, hash: huella.hash } : null,
  };
}

async function modoActual(): Promise<{ modo: ModoSimulador; motivo: string | null }> {
  const [fila] = await db.select().from(simulador).where(eq(simulador.id, 1));
  return { modo: (fila?.modo as ModoSimulador) ?? "registrar", motivo: fila?.motivoObservacion ?? null };
}

export interface ResultadoRemision {
  envioId: string;
  estado: EstadoEnvio;
  numeroRegistro: string | null;
}

/** Remite un título al SNIESE y lo procesa en el acto; si el SNIESE no responde, queda en cola. */
export async function remitirTitulo(tramiteId: string, actorId: string, origen: string): Promise<ResultadoRemision> {
  const tramite = await tramites.get(tramiteId);

  const [pendiente] = await db
    .select()
    .from(envios)
    .where(and(eq(envios.tramiteId, tramiteId), eq(envios.estado, "PENDIENTE")))
    .limit(1);
  if (pendiente) return procesarEnvio(pendiente.id, actorId, origen);

  if (tramite.estado !== "TITULO_EMITIDO" && tramite.estado !== "OBSERVADA_SNIESE") {
    throw new ErrorDominio("TRANSICION_INVALIDA", "Solo se remite un título emitido o uno observado por el SNIESE");
  }

  const datos = await prepararDatos(tramiteId);
  const faltan = camposFaltantes(datos);
  if (faltan.length > 0) {
    throw new ErrorDominio("VALIDACION_INVALIDA", `No se puede remitir. Falta: ${faltan.join(", ")}`);
  }

  const [{ total }] = await db.select({ total: count() }).from(envios).where(eq(envios.tramiteId, tramiteId));
  const clave = claveIdempotencia(tramiteId, Number(total) + 1);
  const [creado] = await db
    .insert(envios)
    .values({ tramiteId, claveIdempotencia: clave, estado: "PENDIENTE", datos, remitidoPor: actorId })
    .onConflictDoNothing({ target: envios.claveIdempotencia })
    .returning();
  // Otro envío simultáneo ganó la misma clave: se procesa ese, no se crea otro (RNF-20).
  const envio = creado ?? (await db.select().from(envios).where(eq(envios.claveIdempotencia, clave)))[0];
  if (!creado) return procesarEnvio(envio.id, actorId, origen);

  await tramites.setEstado(tramiteId, "REMITIDA_SNIESE", actorId);
  await audit.emit({
    tramiteId, tipo: EVENTOS.SNIESE_REMITIDO, actorId, resultado: "ok", origen,
    datos: { envioId: envio.id, envio: Number(total) + 1, secuencia: datos.huella?.secuencia ?? null },
  });
  return procesarEnvio(envio.id, actorId, origen);
}

/**
 * Entrega un envío pendiente al simulador. El bloqueo de fila (SKIP LOCKED) evita que dos
 * reintentos simultáneos registren el mismo título dos veces.
 */
export async function procesarEnvio(envioId: string, actorId: string, origen: string): Promise<ResultadoRemision> {
  const { modo, motivo } = await modoActual();

  const resultado = await db.transaction(async (tx) => {
    const [envio] = await tx
      .select()
      .from(envios)
      .where(and(eq(envios.id, envioId), eq(envios.estado, "PENDIENTE")))
      .for("update", { skipLocked: true });
    if (!envio) {
      const [actual] = await tx.select().from(envios).where(eq(envios.id, envioId));
      if (!actual) throw new ErrorDominio("RECURSO_NO_ENCONTRADO", "Envío no encontrado");
      const [reg] = await tx.select().from(registros).where(eq(registros.tramiteId, actual.tramiteId));
      return { envio: actual, nuevo: false as const, numero: reg?.numeroRegistro ?? null };
    }

    if (modo === "caido") {
      const [act] = await tx
        .update(envios)
        .set({ intentos: sql`${envios.intentos} + 1`, actualizadoEn: new Date(), respuesta: { error: "SNIESE_NO_DISPONIBLE", simulado: true } })
        .where(eq(envios.id, envioId))
        .returning();
      return { envio: act, nuevo: false as const, numero: null };
    }

    const datos = envio.datos as DatosRemision;
    // CTL-19: el SNIESE recibió los datos, con la huella de la bitácora.
    if (datos.huella) {
      await tx
        .insert(huellasRecibidas)
        .values({ envioId, secuencia: datos.huella.secuencia, hash: datos.huella.hash })
        .onConflictDoNothing({ target: huellasRecibidas.envioId });
    }

    if (modo === "observar") {
      const [act] = await tx
        .update(envios)
        .set({
          estado: "OBSERVADO",
          intentos: sql`${envios.intentos} + 1`,
          actualizadoEn: new Date(),
          respuesta: { motivo: motivo ?? MOTIVO_OBSERVACION_POR_DEFECTO, simulado: true },
        })
        .where(eq(envios.id, envioId))
        .returning();
      return { envio: act, nuevo: true as const, numero: null };
    }

    // registrar: un solo registro por título aunque llegue dos veces (RNF-20).
    let [reg] = await tx.select().from(registros).where(eq(registros.tramiteId, envio.tramiteId));
    if (!reg) {
      const [c] = await tx
        .insert(contador)
        .values({ nombre: "registro", valor: 1 })
        .onConflictDoUpdate({ target: contador.nombre, set: { valor: sql`${contador.valor} + 1` } })
        .returning();
      const fecha = hoy();
      [reg] = await tx
        .insert(registros)
        .values({
          numeroRegistro: numeroRegistro(fecha.getFullYear(), c.valor),
          tramiteId: envio.tramiteId,
          numeroTitulo: datos.numeroTitulo ?? "",
          sha256Titulo: datos.sha256Titulo ?? "",
          titular: datos.titular,
          tituloOtorgado: datos.tituloOtorgado,
          carrera: datos.carrera,
          institucion: datos.institucion,
          fechaGrado: datos.fechaGrado,
          fechaRegistro: fechaIso(fecha),
          envioId,
        })
        .returning();
    }
    const [act] = await tx
      .update(envios)
      .set({
        estado: "REGISTRADO",
        intentos: sql`${envios.intentos} + 1`,
        actualizadoEn: new Date(),
        respuesta: { numeroRegistro: reg.numeroRegistro, fechaRegistro: reg.fechaRegistro, simulado: true },
      })
      .where(eq(envios.id, envioId))
      .returning();
    return { envio: act, nuevo: true as const, numero: reg.numeroRegistro };
  });

  const { envio } = resultado;
  if (resultado.nuevo) {
    if (envio.estado === "REGISTRADO") {
      await tramites.setEstado(envio.tramiteId, "REGISTRADA", actorId);
      await audit.emit({
        tramiteId: envio.tramiteId, tipo: EVENTOS.SNIESE_REGISTRADO, actorId, resultado: "ok", origen,
        datos: { envioId, numeroRegistro: resultado.numero },
      });
      await notificaciones.enviar({ usuarioId: (await tramites.get(envio.tramiteId)).usuarioId, tipo: "sniese.registrado", tramiteId: envio.tramiteId });
    } else if (envio.estado === "OBSERVADO") {
      await tramites.setEstado(envio.tramiteId, "OBSERVADA_SNIESE", actorId, "Observación del SNIESE");
      await audit.emit({
        tramiteId: envio.tramiteId, tipo: EVENTOS.SNIESE_OBSERVADO, actorId, resultado: "ok", origen,
        datos: { envioId },
      });
    }
  }
  return { envioId, estado: envio.estado as EstadoEnvio, numeroRegistro: resultado.numero };
}

/** POST /api/sniese/procesar: reintenta la cola; cada título se registra una sola vez. */
export async function procesarCola(actorId: string, origen: string) {
  const pendientes = await db.select({ id: envios.id }).from(envios).where(eq(envios.estado, "PENDIENTE"));
  const resumen = { procesados: 0, registrados: 0, observados: 0, pendientes: 0 };
  for (const { id } of pendientes) {
    const r = await procesarEnvio(id, actorId, origen);
    resumen.procesados++;
    if (r.estado === "REGISTRADO") resumen.registrados++;
    else if (r.estado === "OBSERVADO") resumen.observados++;
    else resumen.pendientes++;
  }
  return resumen;
}

export async function cambiarModo(modo: ModoSimulador, motivo: string | null) {
  await db
    .insert(simulador)
    .values({ id: 1, modo, motivoObservacion: motivo })
    .onConflictDoUpdate({ target: simulador.id, set: { modo, motivoObservacion: motivo, actualizadoEn: new Date() } });
  return modoActual();
}

/** Detalle para el Ente con permiso registrar: envíos, respuestas y registro (RF-18, RF-19). */
export async function detalle(tramiteId: string) {
  const lista = await db.select().from(envios).where(eq(envios.tramiteId, tramiteId)).orderBy(desc(envios.creadoEn));
  const [reg] = await db.select().from(registros).where(eq(registros.tramiteId, tramiteId));
  return {
    tramiteId,
    registro: reg ? { numeroRegistro: reg.numeroRegistro, fechaRegistro: reg.fechaRegistro } : null,
    envios: lista.map((e) => ({
      id: e.id,
      estado: e.estado,
      intentos: e.intentos,
      remitidoPor: e.remitidoPor,
      creadoEn: e.creadoEn.toISOString(),
      actualizadoEn: e.actualizadoEn.toISOString(),
      respuesta: e.respuesta,
    })),
  };
}

/** Panel del Ente: trámites por remitir, envíos recientes y modo del simulador. */
export async function panel() {
  const estados = await tramites.listarParaConciliar();
  const interes = estados.filter((t) =>
    ["TITULO_EMITIDO", "REMITIDA_SNIESE", "OBSERVADA_SNIESE", "REGISTRADA", "LISTA_PARA_ENTREGA"].includes(t.estado),
  ).slice(0, 50);
  const ids = interes.map((t) => t.tramiteId);
  const listaEnvios = ids.length
    ? await db.select().from(envios).where(inArray(envios.tramiteId, ids)).orderBy(desc(envios.creadoEn))
    : [];
  const listaRegistros = ids.length ? await db.select().from(registros).where(inArray(registros.tramiteId, ids)) : [];
  const expedientes = [];
  for (const t of interes) {
    const { codigo } = await tramites.get(t.tramiteId);
    const ultimo = listaEnvios.find((e) => e.tramiteId === t.tramiteId);
    const reg = listaRegistros.find((r) => r.tramiteId === t.tramiteId);
    expedientes.push({
      tramiteId: t.tramiteId,
      codigo,
      estado: t.estado,
      ultimoEnvio: ultimo
        ? { estado: ultimo.estado, intentos: ultimo.intentos, actualizadoEn: ultimo.actualizadoEn.toISOString(), respuesta: ultimo.respuesta }
        : null,
      registro: reg ? { numeroRegistro: reg.numeroRegistro, fechaRegistro: reg.fechaRegistro } : null,
    });
  }
  const [{ enCola }] = await db.select({ enCola: count() }).from(envios).where(eq(envios.estado, "PENDIENTE"));
  return { ...(await modoActual()), enCola: Number(enCola), expedientes };
}

/**
 * Consulta pública de autenticidad (RF-31, RF-37): quien tiene el PDF calcula su SHA-256 y el
 * SNIESE dice si ese documento está registrado. Sin la huella no se puede enumerar nada, y la
 * respuesta no incluye la identificación del titular.
 */
export async function consultaPublica(sha256: string) {
  if (!esSha256(sha256)) throw new ErrorDominio("VALIDACION_INVALIDA", "La huella SHA-256 tiene 64 caracteres hexadecimales");
  const [reg] = await db.select().from(registros).where(eq(registros.sha256Titulo, sha256));
  if (!reg) return { registrado: false as const };
  return {
    registrado: true as const,
    numeroRegistro: reg.numeroRegistro,
    fechaRegistro: reg.fechaRegistro,
    numeroTitulo: reg.numeroTitulo,
    titular: reg.titular,
    tituloOtorgado: reg.tituloOtorgado,
    carrera: reg.carrera,
    institucion: reg.institucion,
    fechaGrado: reg.fechaGrado,
  };
}

export const sniese: PuertoSniese = {
  async remitir(tramiteId: string, actorId: string): Promise<void> {
    await remitirTitulo(tramiteId, actorId, "sniese");
  },

  async estado(tramiteId: string): Promise<EstadoSniese> {
    const [reg] = await db.select().from(registros).where(eq(registros.tramiteId, tramiteId));
    const [pend] = await db
      .select({ id: envios.id })
      .from(envios)
      .where(and(eq(envios.tramiteId, tramiteId), eq(envios.estado, "PENDIENTE")))
      .limit(1);
    return { numeroRegistro: reg?.numeroRegistro ?? null, fechaRegistro: reg?.fechaRegistro ?? null, pendiente: !!pend };
  },

  async huellasRecibidas(): Promise<HuellaRecibida[]> {
    const filas = await db.select().from(huellasRecibidas).orderBy(huellasRecibidas.secuencia);
    return filas.map((h) => ({ secuencia: h.secuencia, hash: h.hash, recibidaEn: h.recibidaEn.toISOString() }));
  },

  async listarParaConciliar(): Promise<RegistroConciliar[]> {
    const filas = await db.select({ tramiteId: registros.tramiteId, numeroRegistro: registros.numeroRegistro }).from(registros);
    return filas;
  },
};
