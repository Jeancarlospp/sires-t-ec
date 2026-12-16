// Acceso a la base de la bitácora (CTL-19). Solo identificadores en los eventos (CTL-22).
// Todas las consultas usan tagged templates de postgres-js: nunca se arma SQL con valores.

import { ErrorDominio } from "@/lib/contracts/errores";
import { hoy } from "@/lib/contracts/fecha";
import type { EventoNuevo, Huella } from "@/lib/contracts/puertos";
import { sql } from "@/lib/db";
import { encadenar, jsonCanonico, recalcularCadena, type EventoEncadenado } from "./cadena";

// Constante fija del bloqueo asesor: serializa las inserciones para que la secuencia no tenga huecos.
const CLAVE_BLOQUEO_BITACORA = 7_310_019;

const LIMITE_POR_DEFECTO = 200;
const LIMITE_MAXIMO = 1000;

interface FilaEvento {
  secuencia: number;
  tramite_id: string | null;
  tipo: string;
  actor_id: string | null;
  resultado: string;
  origen: string;
  datos: string;
  creado_en: string;
  prev_hash: string;
  hash: string;
}

function aEvento(f: FilaEvento): EventoEncadenado {
  return {
    secuencia: f.secuencia,
    tramiteId: f.tramite_id,
    tipo: f.tipo,
    actorId: f.actor_id,
    resultado: f.resultado as EventoEncadenado["resultado"],
    origen: f.origen,
    datos: f.datos,
    creadoEn: f.creado_en,
    prevHash: f.prev_hash,
    hash: f.hash,
  };
}

export async function insertarEvento(e: EventoNuevo): Promise<EventoEncadenado> {
  return sql.begin(async (tx) => {
    // El bloqueo se libera solo al terminar la transacción.
    await tx`SELECT pg_advisory_xact_lock(${CLAVE_BLOQUEO_BITACORA})`;
    const [ultimo] = await tx<{ secuencia: number; hash: string }[]>`
      SELECT secuencia, hash FROM auditoria.eventos ORDER BY secuencia DESC LIMIT 1`;
    const evento = encadenar(ultimo ? { secuencia: ultimo.secuencia, hash: ultimo.hash } : null, {
      tramiteId: e.tramiteId ?? null,
      tipo: e.tipo,
      actorId: e.actorId,
      resultado: e.resultado,
      origen: e.origen,
      datos: jsonCanonico(e.datos ?? {}),
      creadoEn: hoy().toISOString(),
    });
    await tx`
      INSERT INTO auditoria.eventos
        (secuencia, tramite_id, tipo, actor_id, resultado, origen, datos, creado_en, prev_hash, hash)
      VALUES
        (${evento.secuencia}, ${evento.tramiteId}, ${evento.tipo}, ${evento.actorId}, ${evento.resultado},
         ${evento.origen}, ${evento.datos}, ${evento.creadoEn}, ${evento.prevHash}, ${evento.hash})`;
    return evento;
  });
}

export async function todosLosEventos(): Promise<EventoEncadenado[]> {
  const filas = await sql<FilaEvento[]>`SELECT * FROM auditoria.eventos ORDER BY secuencia ASC`;
  return filas.map(aEvento);
}

export async function listarEventos(
  opciones: { tramiteId?: string; limite?: number } = {},
): Promise<EventoEncadenado[]> {
  const pedido = opciones.limite ?? LIMITE_POR_DEFECTO;
  const limite = Math.min(Math.max(Math.trunc(pedido) || LIMITE_POR_DEFECTO, 1), LIMITE_MAXIMO);
  const filas = opciones.tramiteId
    ? await sql<FilaEvento[]>`
        SELECT * FROM auditoria.eventos WHERE tramite_id = ${opciones.tramiteId}
        ORDER BY secuencia DESC LIMIT ${limite}`
    : await sql<FilaEvento[]>`SELECT * FROM auditoria.eventos ORDER BY secuencia DESC LIMIT ${limite}`;
  return filas.map(aEvento);
}

export async function ultimaHuella(): Promise<Huella | null> {
  const [fila] = await sql<{ secuencia: number; hash: string }[]>`
    SELECT secuencia, hash FROM auditoria.eventos ORDER BY secuencia DESC LIMIT 1`;
  return fila ? { secuencia: fila.secuencia, hash: fila.hash } : null;
}

/** Sirve para no registrar dos veces la misma alerta. */
export async function existeEvento(tipo: string, datosCanonicos: string): Promise<boolean> {
  const [fila] = await sql<{ existe: boolean }[]>`
    SELECT EXISTS (
      SELECT 1 FROM auditoria.eventos WHERE tipo = ${tipo} AND datos = ${datosCanonicos}
    ) AS existe`;
  return fila?.existe ?? false;
}

/**
 * SOLO PARA LA DEMO E8. Simula a un funcionario con acceso directo a la base que
 * cambia quién hizo algo (AT2; T1070, T1565.001): desactiva el trigger, altera el
 * actor del evento y, si `recalcular`, rehace toda la cadena para ocultarlo.
 */
export async function alterarEventoDemo(secuencia: number, actorId: string, recalcular: boolean): Promise<void> {
  await sql.begin(async (tx) => {
    // En PostgreSQL el DDL es transaccional: si algo falla, el trigger queda como estaba.
    await tx.unsafe("ALTER TABLE auditoria.eventos DISABLE TRIGGER eventos_sin_cambios");

    const actualizadas = await tx`
      UPDATE auditoria.eventos SET actor_id = ${actorId} WHERE secuencia = ${secuencia} RETURNING secuencia`;
    if (actualizadas.length === 0) {
      throw new ErrorDominio("RECURSO_NO_ENCONTRADO", `No existe el evento ${secuencia}`);
    }

    if (recalcular) {
      const filas = await tx<FilaEvento[]>`SELECT * FROM auditoria.eventos ORDER BY secuencia ASC`;
      const actuales = filas.map(aEvento);
      const nuevos = recalcularCadena(actuales);
      for (let i = 0; i < nuevos.length; i++) {
        const n = nuevos[i];
        if (n.prevHash === actuales[i].prevHash && n.hash === actuales[i].hash) continue;
        await tx`
          UPDATE auditoria.eventos SET prev_hash = ${n.prevHash}, hash = ${n.hash}
          WHERE secuencia = ${n.secuencia}`;
      }
    }

    await tx.unsafe("ALTER TABLE auditoria.eventos ENABLE TRIGGER eventos_sin_cambios");
  });
}
