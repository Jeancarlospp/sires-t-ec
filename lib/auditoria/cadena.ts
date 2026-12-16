// Cadena de huellas de la bitácora (CTL-19; RF-29, RNF-08).
//
// Cada evento guarda el hash del anterior. Si alguien cambia o borra un evento
// directamente en la base, la cadena deja de cuadrar desde ese punto y la
// verificación dice en qué evento se rompe.
//
// La cadena sola no basta contra quien controla la base: puede alterar un
// evento y recalcular todos los hashes siguientes, o borrar los últimos
// eventos. Eso lo detecta el anclaje en terceros (anclaje.ts): la huella que ya
// tienen el SNIESE y la Contraloría no se puede cambiar desde la universidad.
//
// Detalles que evitan falsas alarmas:
// - `datos` se guarda como texto JSON canónico (claves ordenadas), no como
//   jsonb: PostgreSQL reordena jsonb y eso cambiaría el hash sin que nadie
//   haya alterado nada.
// - `creadoEn` se guarda como texto ISO por la misma razón (precisión de fechas).

import { createHash } from "node:crypto";

export const HASH_GENESIS = "0".repeat(64);

/** Lo que se registra de cada acción. Sin datos personales: solo identificadores (CTL-22). */
export interface DatosEvento {
  tramiteId: string | null;
  tipo: string;
  actorId: string | null;
  resultado: "ok" | "rechazado" | "error";
  origen: string;
  /** Texto JSON canónico, producido por jsonCanonico(). */
  datos: string;
  /** Fecha y hora en formato ISO 8601. */
  creadoEn: string;
}

export interface EventoEncadenado extends DatosEvento {
  secuencia: number;
  prevHash: string;
  hash: string;
}

export interface Huella {
  secuencia: number;
  hash: string;
}

export type ProblemaCadena =
  | "SECUENCIA_FALTANTE"
  | "ENLACE_ROTO"
  | "HASH_NO_COINCIDE";

export interface ResultadoVerificacion {
  integra: boolean;
  total: number;
  huella: Huella | null;
  problema?: { secuencia: number; tipo: ProblemaCadena; detalle: string };
}

/** JSON con las claves ordenadas, para que el mismo dato produzca siempre el mismo texto. */
export function jsonCanonico(valor: unknown): string {
  return JSON.stringify(ordenar(valor));
}

export function calcularHash(secuencia: number, prevHash: string, evento: DatosEvento): string {
  const contenido = jsonCanonico({ ...camposDe(evento), secuencia, prevHash });
  return createHash("sha256").update(contenido, "utf8").digest("hex");
}

/** Crea el siguiente eslabón a partir del último evento guardado (o null si es el primero). */
export function encadenar(anterior: Huella | null, evento: DatosEvento): EventoEncadenado {
  const secuencia = anterior ? anterior.secuencia + 1 : 1;
  const prevHash = anterior ? anterior.hash : HASH_GENESIS;
  return { ...camposDe(evento), secuencia, prevHash, hash: calcularHash(secuencia, prevHash, evento) };
}

/**
 * Rehace toda la cadena. Es lo que haría un atacante con acceso a la base para
 * ocultar una alteración; se usa en la demo "alterar y recalcular" (CTL-18).
 */
export function recalcularCadena(eventos: DatosEvento[]): EventoEncadenado[] {
  const resultado: EventoEncadenado[] = [];
  for (const evento of eventos) {
    resultado.push(encadenar(resultado.at(-1) ?? null, evento));
  }
  return resultado;
}

/** Recibe los eventos ordenados por secuencia. */
export function verificarCadena(eventos: EventoEncadenado[]): ResultadoVerificacion {
  let anterior: EventoEncadenado | null = null;
  for (const evento of eventos) {
    const esperada = anterior ? anterior.secuencia + 1 : 1;
    if (evento.secuencia !== esperada) {
      return roto(eventos, esperada, "SECUENCIA_FALTANTE", `Falta el evento ${esperada}: alguien lo borró`);
    }
    const prevEsperado = anterior ? anterior.hash : HASH_GENESIS;
    if (evento.prevHash !== prevEsperado) {
      return roto(eventos, evento.secuencia, "ENLACE_ROTO", "No apunta al evento anterior");
    }
    if (calcularHash(evento.secuencia, evento.prevHash, evento) !== evento.hash) {
      return roto(eventos, evento.secuencia, "HASH_NO_COINCIDE", "Su contenido fue modificado");
    }
    anterior = evento;
  }
  return { integra: true, total: eventos.length, huella: huellaDe(eventos) };
}

/** Secuencia y hash del último evento: lo que se entrega a los terceros. */
export function huellaDe(eventos: EventoEncadenado[]): Huella | null {
  const ultimo = eventos.at(-1);
  return ultimo ? { secuencia: ultimo.secuencia, hash: ultimo.hash } : null;
}

function camposDe(evento: DatosEvento): DatosEvento {
  const { tramiteId, tipo, actorId, resultado, origen, datos, creadoEn } = evento;
  return { tramiteId, tipo, actorId, resultado, origen, datos, creadoEn };
}

function roto(
  eventos: EventoEncadenado[],
  secuencia: number,
  tipo: ProblemaCadena,
  detalle: string,
): ResultadoVerificacion {
  return { integra: false, total: eventos.length, huella: huellaDe(eventos), problema: { secuencia, tipo, detalle } };
}

function ordenar(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(ordenar);
  if (valor && typeof valor === "object") {
    return Object.fromEntries(
      Object.entries(valor as Record<string, unknown>)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, v]) => [k, ordenar(v)]),
    );
  }
  if (typeof valor === "number" && !Number.isFinite(valor)) {
    throw new Error("La bitácora no admite números no finitos");
  }
  return valor;
}
