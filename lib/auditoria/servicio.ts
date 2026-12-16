// Servicio de auditoría: la lógica de las rutas /api/auditoria/*.
// Cada función recibe quién la pide (actorId) y desde dónde (origen) para dejar rastro.
import { EVENTOS } from "@/lib/contracts/eventos";
import type { ModoAlteracion } from "@/lib/contracts/esquemas";
import { hoy } from "@/lib/contracts/fecha";
import { emision } from "@/lib/emision";
import { sniese } from "@/lib/sniese";
import { tramites } from "@/lib/tramites";
import { audit } from "./index";
import { jsonCanonico, verificarCadena, type EventoEncadenado, type Huella } from "./cadena";
import { anclajesPerdidos, compararConAnclajes, type DiferenciaAnclaje, type HuellaAnclada, type Testigo } from "./anclaje";
import { conciliar, type Diferencia } from "./conciliacion";
import {
  alterarEventoDemo,
  existeEvento,
  listarEventos,
  todosLosEventos,
  ultimaHuella,
} from "./repositorio";
import { enviarAnclajeContraloria, leerAnclajesContraloria, leerAnclajesSniese } from "./testigos";

export type Veredicto = "INTEGRA" | "CADENA_ROTA" | "ANCLAJE_NO_COINCIDE" | "SIN_CONFIRMAR";

export interface ResultadoVerificacion {
  veredicto: Veredicto;
  cadena: {
    integra: boolean;
    total: number;
    huella: Huella | null;
    problema: { secuencia: number; tipo: string; detalle: string } | null;
  };
  anclajes: HuellaAnclada[];
  diferencias: DiferenciaAnclaje[];
  testigosNoDisponibles: Testigo[];
  verificadoEn: string;
}

/** Registra la alerta solo si no se registró antes la misma: así verificar muchas veces no llena la bitácora. */
async function alertarUnaVez(
  tipo: (typeof EVENTOS)[keyof typeof EVENTOS],
  datos: Record<string, unknown>,
  actorId: string,
  origen: string,
): Promise<void> {
  if (await existeEvento(tipo, jsonCanonico(datos))) return;
  await audit.emit({ tipo, actorId, resultado: "error", origen, datos });
}

export async function verificar(actorId: string, origen: string): Promise<ResultadoVerificacion> {
  const eventos = await todosLosEventos();
  const cadena = verificarCadena(eventos);

  // Cada testigo por separado: si uno no responde se anota y se sigue con el otro.
  const anclajes: HuellaAnclada[] = [];
  const testigosNoDisponibles: Testigo[] = [];
  const perdidos: DiferenciaAnclaje[] = [];
  const lecturas: [Testigo, () => Promise<HuellaAnclada[]>][] = [
    ["CONTRALORIA", leerAnclajesContraloria],
    ["SNIESE", leerAnclajesSniese],
  ];
  for (const [testigo, leer] of lecturas) {
    try {
      const propios = await leer();
      anclajes.push(...propios);
      // Solo con testigos que respondieron: lo que la bitácora dice haber entregado y ya no está.
      perdidos.push(...anclajesPerdidos(eventos, propios, testigo));
    } catch {
      testigosNoDisponibles.push(testigo);
    }
  }

  const diferencias = [...compararConAnclajes(eventos, anclajes), ...perdidos];
  // "Íntegra" exige al menos un testigo que confirme y ninguno caído (AM-25):
  // sin testigos no hay con qué contrastar una cadena recalculada.
  const veredicto: Veredicto = !cadena.integra
    ? "CADENA_ROTA"
    : diferencias.length > 0
      ? "ANCLAJE_NO_COINCIDE"
      : testigosNoDisponibles.length > 0 || anclajes.length === 0
        ? "SIN_CONFIRMAR"
        : "INTEGRA";

  if (cadena.problema) {
    await alertarUnaVez(
      EVENTOS.CADENA_ROTA,
      { secuencia: cadena.problema.secuencia, problema: cadena.problema.tipo },
      actorId,
      origen,
    );
  }
  for (const d of diferencias) {
    await alertarUnaVez(
      EVENTOS.ANCLAJE_NO_COINCIDE,
      { testigo: d.testigo, secuencia: d.secuencia, tipo: d.tipo },
      actorId,
      origen,
    );
  }

  return {
    veredicto,
    cadena: {
      integra: cadena.integra,
      total: cadena.total,
      huella: cadena.huella,
      problema: cadena.problema ?? null,
    },
    anclajes,
    diferencias,
    testigosNoDisponibles,
    verificadoEn: hoy().toISOString(),
  };
}

/** Envía la huella actual a la Contraloría y deja constancia en la bitácora. */
export async function anclar(
  actorId: string,
  origen: string,
): Promise<
  { huella: null } | { huella: Huella; enviadoA: string; ancladaEn: string }
> {
  const huella = await ultimaHuella();
  if (!huella) return { huella: null };

  const ancladaEn = hoy().toISOString();
  await enviarAnclajeContraloria(huella, ancladaEn);
  // El evento va después del envío: no se registra un anclaje que no salió.
  await audit.emit({
    tipo: EVENTOS.ANCLAJE,
    actorId,
    resultado: "ok",
    origen,
    datos: { testigo: "CONTRALORIA", secuencia: huella.secuencia, hash: huella.hash },
  });
  return { huella, enviadoA: process.env.CONTRALORIA_CORREO ?? "", ancladaEn };
}

export async function conciliacion(
  actorId: string,
  origen: string,
): Promise<{
  diferencias: Diferencia[];
  totales: { tramites: number; titulos: number; registros: number; eventos: number };
  revisadoEn: string;
}> {
  const [listaTramites, titulos, registros, eventos] = await Promise.all([
    tramites.listarParaConciliar(),
    emision.listarParaConciliar(),
    sniese.listarParaConciliar(),
    todosLosEventos(),
  ]);
  const diferencias = conciliar({ tramites: listaTramites, titulos, registros, eventos });

  for (const d of diferencias) {
    await alertarUnaVez(
      EVENTOS.CONCILIACION_DIFERENCIA,
      { tipo: d.tipo, tramiteId: d.tramiteId, numeroTitulo: d.numeroTitulo },
      actorId,
      origen,
    );
  }

  return {
    diferencias,
    totales: {
      tramites: listaTramites.length,
      titulos: titulos.length,
      registros: registros.length,
      eventos: eventos.length,
    },
    revisadoEn: hoy().toISOString(),
  };
}

/** ¿El evento es un cambio de estado cuyo destino es APROBADA? (la aprobación del seed). */
function esAprobacion(e: EventoEncadenado): boolean {
  if (e.tipo !== EVENTOS.ESTADO_CAMBIADO) return false;
  try {
    return (JSON.parse(e.datos) as { a?: unknown }).a === "APROBADA";
  } catch {
    return false;
  }
}

/**
 * Simula una alteración de la bitácora por un administrador de base de datos (CTL-18).
 * Primero deja constancia de que se ejecutó la demo: la demo misma queda en la bitácora.
 */
export async function alterarDemo(
  modo: ModoAlteracion,
  actorId: string,
  origen: string,
): Promise<{ modo: ModoAlteracion; secuencia: number; detalle: string }> {
  await audit.emit({
    tipo: EVENTOS.DEMO_EJECUTADA,
    actorId,
    resultado: "ok",
    origen,
    datos: { modo },
  });

  const eventos = await todosLosEventos();
  const objetivo = eventos.find(esAprobacion) ?? eventos[0];
  if (!objetivo) throw new Error("La bitácora está vacía: no hay evento que alterar");

  // Si el actor ya es el de la demo (se repitió sin db:reset), se usa otro para que sí cambie algo.
  const actorAnterior = objetivo.actorId ?? "(sin actor)";
  const actorNuevo = objetivo.actorId === "ente.mixto" ? "firmante2" : "ente.mixto";
  const recalcular = modo === "recalcular";
  await alterarEventoDemo(objetivo.secuencia, actorNuevo, recalcular);

  const cambio = `Se cambió el actor del evento ${objetivo.secuencia} de ${actorAnterior} a ${actorNuevo}`;
  const detalle = recalcular
    ? `${cambio} y se recalcularon los hashes de toda la cadena desde ese evento. ` +
      "La cadena queda internamente íntegra, pero la huella ya no coincide con la que tienen la Contraloría y el SNIESE: " +
      "al verificar se detecta como ANCLAJE_NO_COINCIDE."
    : `${cambio} sin recalcular los hashes. ` +
      "La cadena queda rota en ese evento: al verificar se detecta como CADENA_ROTA.";
  return { modo, secuencia: objetivo.secuencia, detalle };
}

export async function listar(tramiteId?: string, limite?: number): Promise<EventoEncadenado[]> {
  return listarEventos({ tramiteId, limite });
}
