// Anclaje de la huella de la bitácora en terceros (CTL-19; RNF-28 propuesto).
//
// La huella (secuencia y hash del último evento) se entrega a alguien de
// afuera de la universidad:
// - En cada remisión al SNIESE, dentro de los datos del título (lo hace el
//   módulo sniese con audit.huellaActual()).
// - Al cierre del día, por correo a la Contraloría (CONTRALORIA_CORREO).
//
// Quien controla la base y el servidor puede recalcular toda la cadena, pero no
// puede cambiar lo que ya tienen esos terceros. Al verificar, se compara la
// cadena con cada huella anclada: si no coincide, alguien alteró la bitácora y
// la recalculó (posible fraude interno). Si el tercero tiene una secuencia que
// ya no existe, alguien borró los últimos eventos.

import { EVENTOS } from "@/lib/contracts/eventos";
import type { EventoEncadenado, Huella } from "./cadena";

export type Testigo = "CONTRALORIA" | "SNIESE";

export interface HuellaAnclada extends Huella {
  testigo: Testigo;
  ancladaEn: string;
}

export type ProblemaAnclaje = "EVENTO_ANCLADO_NO_EXISTE" | "HASH_NO_COINCIDE" | "ANCLAJE_PERDIDO";

export interface DiferenciaAnclaje {
  testigo: Testigo;
  secuencia: number;
  tipo: ProblemaAnclaje;
  hashAnclado: string;
  hashActual: string | null;
  detalle: string;
}

const ASUNTO = "SIRES-T EC: huella de la bitácora";

/** Correo de cierre del día para la Contraloría. Solo la huella: ningún dato personal. */
export function mensajeAnclaje(huella: Huella, fecha: string): { asunto: string; texto: string } {
  return {
    asunto: `${ASUNTO} ${fecha.slice(0, 10)}`,
    texto: [
      "Huella de cierre de la bitácora de SIRES-T EC.",
      "Consérvela: permite comprobar que la bitácora no fue alterada después de esta fecha.",
      "",
      `fecha: ${fecha}`,
      `secuencia: ${huella.secuencia}`,
      `hash: ${huella.hash}`,
    ].join("\n"),
  };
}

/** Lee la huella de un correo de anclaje; null si el texto no tiene el formato esperado. */
export function leerMensajeAnclaje(texto: string): { huella: Huella; fecha: string } | null {
  const secuencia = texto.match(/^secuencia:\s*(\d+)\s*$/m);
  const hash = texto.match(/^hash:\s*([0-9a-f]{64})\s*$/m);
  const fecha = texto.match(/^fecha:\s*(\S+)\s*$/m);
  if (!secuencia || !hash || !fecha) return null;
  return { huella: { secuencia: Number(secuencia[1]), hash: hash[1] }, fecha: fecha[1] };
}

export function esAsuntoDeAnclaje(asunto: string): boolean {
  return asunto.startsWith(ASUNTO);
}

/** Compara la cadena actual con las huellas que tienen los terceros. Vacío = todo coincide. */
export function compararConAnclajes(
  eventos: EventoEncadenado[],
  anclajes: HuellaAnclada[],
): DiferenciaAnclaje[] {
  const porSecuencia = new Map(eventos.map((e) => [e.secuencia, e.hash]));
  const diferencias: DiferenciaAnclaje[] = [];

  for (const anclaje of anclajes) {
    const hashActual = porSecuencia.get(anclaje.secuencia) ?? null;
    if (hashActual === null) {
      diferencias.push({
        ...base(anclaje, hashActual),
        tipo: "EVENTO_ANCLADO_NO_EXISTE",
        detalle: `${nombre(anclaje.testigo)} tiene el evento ${anclaje.secuencia}, que ya no está en la bitácora: alguien borró eventos`,
      });
    } else if (hashActual !== anclaje.hash) {
      diferencias.push({
        ...base(anclaje, hashActual),
        tipo: "HASH_NO_COINCIDE",
        detalle: `El evento ${anclaje.secuencia} no coincide con la huella que tiene ${nombre(anclaje.testigo)}: la bitácora fue alterada y recalculada`,
      });
    }
  }
  return diferencias;
}

/**
 * Anclajes que la propia bitácora dice haber entregado al testigo y que el testigo ya no tiene
 * (por ejemplo, se vació su buzón). Sin esto, borrar la copia externa dejaría una verificación
 * "sin nada que comparar" (AM-25). Solo se llama con testigos que sí respondieron.
 */
export function anclajesPerdidos(
  eventos: EventoEncadenado[],
  anclajes: HuellaAnclada[],
  testigo: Testigo,
): DiferenciaAnclaje[] {
  const tiene = new Set(
    anclajes.filter((a) => a.testigo === testigo).map((a) => `${a.secuencia}:${a.hash}`),
  );
  const perdidos: DiferenciaAnclaje[] = [];
  for (const e of eventos) {
    if (e.tipo !== EVENTOS.ANCLAJE) continue;
    let datos: { testigo?: unknown; secuencia?: unknown; hash?: unknown };
    try {
      datos = JSON.parse(e.datos);
    } catch {
      continue;
    }
    if (datos.testigo !== testigo) continue;
    if (typeof datos.secuencia !== "number" || typeof datos.hash !== "string") continue;
    if (tiene.has(`${datos.secuencia}:${datos.hash}`)) continue;
    perdidos.push({
      testigo,
      secuencia: datos.secuencia,
      tipo: "ANCLAJE_PERDIDO",
      hashAnclado: datos.hash,
      hashActual: null,
      detalle: `La bitácora registra que se entregó la huella del evento ${datos.secuencia} a ${nombre(testigo)}, pero el testigo ya no la tiene: alguien borró la copia externa`,
    });
  }
  return perdidos;
}

function base(anclaje: HuellaAnclada, hashActual: string | null) {
  return { testigo: anclaje.testigo, secuencia: anclaje.secuencia, hashAnclado: anclaje.hash, hashActual };
}

function nombre(testigo: Testigo): string {
  return testigo === "CONTRALORIA" ? "la Contraloría" : "el SNIESE";
}
