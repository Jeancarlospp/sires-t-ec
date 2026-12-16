// Reglas puras del módulo de trámites: sin base de datos ni efectos de lado.
// Se prueban en tramites.test.ts y son el único lugar donde se decide un estado.
import { cedulaValida } from "@/lib/contracts/esquemas";
import type { EstadoTramite } from "@/lib/contracts/tramite";
import { esActivo } from "@/lib/contracts/tramite";

/** RF-35 / RN-12: máximo de intentos de subsanación por trámite. */
export const MAX_INTENTOS = 5;

/** RF-07: correlativo de seis dígitos con el año de la demo. */
export function codigoDe(correlativo: number): string {
  return `SIR-2026-${String(correlativo).padStart(6, "0")}`;
}

/** RN-08 / plan 6: estados que cuentan como trámite activo. */
export const ESTADOS_ACTIVOS: readonly EstadoTramite[] = [
  "ENVIADA", "EN_VERIFICACION", "OBSERVADA", "ATENCION_PRESENCIAL",
  "APROBADA", "TITULO_EMITIDO", "REMITIDA_SNIESE", "OBSERVADA_SNIESE",
  "REGISTRADA", "LISTA_PARA_ENTREGA", "ENTREGADA",
];

export function esTramiteActivo(estado: EstadoTramite): boolean {
  return esActivo(estado);
}

/** RF-12: el reenvío solo es posible después de una observación. */
export function puedeReenviar(estado: EstadoTramite): boolean {
  return estado === "OBSERVADA";
}

/**
 * RF-35: cada reenvío cuenta como un intento. Al agotar el quinto, el trámite
 * termina en atención presencial; antes vuelve a verificación.
 * El estado devuelto es el destino final tras el reenvío (puede implicar dos
 * transiciones legales: OBSERVADA -> EN_VERIFICACION -> ATENCION_PRESENCIAL).
 */
export function estadoTrasReenvio(intentosTrasReenvio: number): EstadoTramite {
  return intentosTrasReenvio >= MAX_INTENTOS ? "ATENCION_PRESENCIAL" : "EN_VERIFICACION";
}

export function intentosRestantes(intentos: number): number {
  return Math.max(0, MAX_INTENTOS - intentos);
}

/** RF-10: no se aprueba sin ítems verificados y todos conformes. */
export function checklistCompleto(items: readonly { conforme: boolean }[]): boolean {
  return items.length > 0 && items.every((i) => i.conforme);
}

/** RF-12: solo se reenvía si todas las observaciones están respondidas. */
export function observacionesRespondidas(items: readonly { respondida: boolean }[]): boolean {
  return items.every((i) => i.respondida);
}

/** RF-09: cédula ecuatoriana válida o pasaporte (6 a 12 caracteres alfanuméricos). */
export function identificacionValida(valor: string): boolean {
  if (/^\d{10}$/.test(valor)) return cedulaValida(valor);
  return /^[A-Z0-9]{6,12}$/i.test(valor);
}
