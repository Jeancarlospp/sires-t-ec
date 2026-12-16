// Conciliación de títulos (CTL-27; RF-29, RN-05).
//
// La cadena de huellas prueba que la bitácora no fue alterada, pero no ve lo
// que se hace por fuera de la aplicación: si alguien inserta un título o cambia
// el estado de un trámite directamente en la base, no se genera ningún evento y
// la cadena sigue íntegra (AM-34, T1565.001). La conciliación cruza lo que dicen
// los datos con lo que dice la bitácora: un título que existe sin los eventos
// que debieron producirlo es una puerta trasera. Es el equivalente de "más
// atendidos que turnos" del Caso Jaque en la ANT.
//
// La bitácora es la fuente de verdad sobre quién aprobó y quién firmó: una
// columna "aprobadoPor" se puede cambiar en la base; un evento encadenado y
// anclado, no.
//
// Convención que deben seguir los módulos al llamar a audit.emit:
// - Todo cambio de estado de un trámite, incluida su creación, se registra con
//   tipo TIPO.CAMBIO_ESTADO y datos {"a": "<ESTADO>"} (Pablo).
// - Toda firma de un título se registra con tipo TIPO.TITULO_FIRMADO (Solano).

import { EVENTOS } from "@/lib/contracts/eventos";
import type { EventoEncadenado } from "./cadena";

export const TIPO = {
  CAMBIO_ESTADO: EVENTOS.ESTADO_CAMBIADO,
  TITULO_FIRMADO: EVENTOS.TITULO_FIRMADO,
} as const;

export interface TramiteConciliar {
  tramiteId: string;
  estado: string;
  aprobadoPor: string | null;
}

/** Solo la versión vigente de cada título (una corrección conserva el número). */
export interface TituloConciliar {
  tramiteId: string;
  numeroTitulo: string;
  firmadoPor: string | null;
  entregado: boolean;
}

export interface RegistroConciliar {
  tramiteId: string;
  numeroRegistro: string | null;
}

export type TipoDiferencia =
  | "TITULO_SIN_TRAMITE"
  | "TITULO_SIN_APROBACION"
  | "FIRMA_SIN_EVENTO"
  | "APROBO_Y_FIRMO_LA_MISMA_PERSONA"
  | "APROBADOR_NO_COINCIDE"
  | "FIRMANTE_NO_COINCIDE"
  | "ENTREGADO_SIN_REGISTRO"
  | "NUMERO_DUPLICADO"
  | "NUMERO_FALTANTE"
  | "ESTADO_SIN_EVENTO"
  | "ESTADO_NO_COINCIDE";

export interface Diferencia {
  tipo: TipoDiferencia;
  tramiteId: string | null;
  numeroTitulo: string | null;
  detalle: string;
}

export interface EntradaConciliacion {
  tramites: TramiteConciliar[];
  titulos: TituloConciliar[];
  registros: RegistroConciliar[];
  eventos: EventoEncadenado[];
}

export function conciliar({ tramites, titulos, registros, eventos }: EntradaConciliacion): Diferencia[] {
  const bitacora = resumirBitacora(eventos);
  const tramitePorId = new Map(tramites.map((t) => [t.tramiteId, t]));
  const registroPorTramite = new Map(registros.map((r) => [r.tramiteId, r]));
  const diferencias: Diferencia[] = [];
  const agregar = (tipo: TipoDiferencia, tramiteId: string | null, numeroTitulo: string | null, detalle: string) =>
    diferencias.push({ tipo, tramiteId, numeroTitulo, detalle });

  for (const titulo of titulos) {
    const { tramiteId, numeroTitulo } = titulo;
    if (!tramitePorId.has(tramiteId)) {
      agregar("TITULO_SIN_TRAMITE", tramiteId, numeroTitulo, "El título existe pero su trámite no");
    }
    if (titulo.firmadoPor) {
      const aprobador = bitacora.aprobador.get(tramiteId);
      if (!aprobador) {
        agregar("TITULO_SIN_APROBACION", tramiteId, numeroTitulo, "Está firmado, pero la bitácora no registra ninguna aprobación de su trámite");
      }
      const firmante = bitacora.firmante.get(tramiteId);
      if (!firmante) {
        agregar("FIRMA_SIN_EVENTO", tramiteId, numeroTitulo, "Está firmado, pero la bitácora no registra la firma");
      } else if (firmante !== titulo.firmadoPor) {
        agregar("FIRMANTE_NO_COINCIDE", tramiteId, numeroTitulo, "Quien figura como firmante no es quien firmó según la bitácora");
      }
      if (aprobador && aprobador === (firmante ?? titulo.firmadoPor)) {
        agregar("APROBO_Y_FIRMO_LA_MISMA_PERSONA", tramiteId, numeroTitulo, "La misma persona aprobó el trámite y firmó el título");
      }
    }
    if (titulo.entregado && !registroPorTramite.get(tramiteId)?.numeroRegistro) {
      agregar("ENTREGADO_SIN_REGISTRO", tramiteId, numeroTitulo, "Se entregó sin registro en el SNIESE (RN-05)");
    }
  }

  diferencias.push(...revisarNumeracion(titulos));

  for (const tramite of tramites) {
    const ultimo = bitacora.ultimoEstado.get(tramite.tramiteId);
    if (ultimo === undefined) {
      agregar("ESTADO_SIN_EVENTO", tramite.tramiteId, null, `Está en ${tramite.estado}, pero la bitácora no registra ningún cambio de estado`);
    } else if (ultimo !== tramite.estado) {
      agregar("ESTADO_NO_COINCIDE", tramite.tramiteId, null, `Está en ${tramite.estado}, pero según la bitácora debería estar en ${ultimo}`);
    }
    const aprobador = bitacora.aprobador.get(tramite.tramiteId);
    if (tramite.aprobadoPor && aprobador && tramite.aprobadoPor !== aprobador) {
      agregar("APROBADOR_NO_COINCIDE", tramite.tramiteId, null, "Quien figura como aprobador no es quien aprobó según la bitácora");
    }
  }
  return diferencias;
}

interface ResumenBitacora {
  ultimoEstado: Map<string, string>;
  aprobador: Map<string, string>;
  firmante: Map<string, string>;
}

function resumirBitacora(eventos: EventoEncadenado[]): ResumenBitacora {
  const resumen: ResumenBitacora = { ultimoEstado: new Map(), aprobador: new Map(), firmante: new Map() };
  for (const evento of eventos) {
    if (!evento.tramiteId || evento.resultado !== "ok") continue;
    if (evento.tipo === TIPO.CAMBIO_ESTADO) {
      const estado = estadoDe(evento.datos);
      if (!estado) continue;
      resumen.ultimoEstado.set(evento.tramiteId, estado);
      if (estado === "APROBADA" && evento.actorId) {
        resumen.aprobador.set(evento.tramiteId, evento.actorId);
      }
    } else if (evento.tipo === TIPO.TITULO_FIRMADO && evento.actorId) {
      resumen.firmante.set(evento.tramiteId, evento.actorId);
    }
  }
  return resumen;
}

function revisarNumeracion(titulos: TituloConciliar[]): Diferencia[] {
  const diferencias: Diferencia[] = [];
  const vistos = new Map<string, number>();
  const numeros: number[] = [];

  for (const { numeroTitulo } of titulos) {
    vistos.set(numeroTitulo, (vistos.get(numeroTitulo) ?? 0) + 1);
    const correlativo = numeroTitulo.match(/(\d+)$/);
    if (correlativo) numeros.push(Number(correlativo[1]));
  }
  for (const [numeroTitulo, veces] of vistos) {
    if (veces > 1) {
      diferencias.push({ tipo: "NUMERO_DUPLICADO", tramiteId: null, numeroTitulo, detalle: `El número aparece ${veces} veces` });
    }
  }

  const unicos = [...new Set(numeros)].sort((a, b) => a - b);
  for (let i = 1; i < unicos.length; i++) {
    for (let falta = unicos[i - 1] + 1; falta < unicos[i]; falta++) {
      diferencias.push({
        tipo: "NUMERO_FALTANTE",
        tramiteId: null,
        numeroTitulo: null,
        detalle: `Falta el título con correlativo ${falta}: se emitió y luego se borró, o se saltó`,
      });
    }
  }
  return diferencias;
}

function estadoDe(datos: string): string | null {
  try {
    const valor = JSON.parse(datos) as { a?: unknown };
    return typeof valor.a === "string" ? valor.a : null;
  } catch {
    return null;
  }
}
