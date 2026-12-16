// Contrato congelado: estados y transiciones del trámite (plan 7.1, requisitos 4.4).
// Solo Pablo implementa tramites.setEstado, que rechaza con TRANSICION_INVALIDA todo lo que no esté aquí.

export const ESTADOS = [
  "ENVIADA", "EN_VERIFICACION", "OBSERVADA", "ATENCION_PRESENCIAL", "CERRADA",
  "APROBADA", "TITULO_EMITIDO", "REMITIDA_SNIESE", "OBSERVADA_SNIESE",
  "REGISTRADA", "LISTA_PARA_ENTREGA", "ENTREGADA", "FINALIZADA",
] as const;
export type EstadoTramite = (typeof ESTADOS)[number];

export const TRANSICIONES: Record<EstadoTramite, EstadoTramite[]> = {
  ENVIADA: ["EN_VERIFICACION"],                                      // Pablo
  EN_VERIFICACION: ["OBSERVADA", "APROBADA", "ATENCION_PRESENCIAL"], // Pablo
  OBSERVADA: ["EN_VERIFICACION", "CERRADA"],                         // Pablo
  ATENCION_PRESENCIAL: ["EN_VERIFICACION", "CERRADA"],               // Pablo
  APROBADA: ["TITULO_EMITIDO"],                                      // Solano
  TITULO_EMITIDO: ["REMITIDA_SNIESE"],                               // Alex
  REMITIDA_SNIESE: ["OBSERVADA_SNIESE", "REGISTRADA"],               // Alex
  OBSERVADA_SNIESE: ["REMITIDA_SNIESE"],                             // Alex
  REGISTRADA: ["LISTA_PARA_ENTREGA"],                                // Alex
  LISTA_PARA_ENTREGA: ["ENTREGADA"],                                 // Solano
  ENTREGADA: ["FINALIZADA"],                                         // Solano
  FINALIZADA: [],
  CERRADA: [],
};

export const ESTADOS_FINALES: readonly EstadoTramite[] = ["CERRADA", "FINALIZADA"];

/** Un trámite está activo mientras no llegue a un estado final. */
export function esActivo(estado: EstadoTramite): boolean {
  return !ESTADOS_FINALES.includes(estado);
}

export function puedeTransicionar(de: EstadoTramite, a: EstadoTramite): boolean {
  return TRANSICIONES[de].includes(a);
}
