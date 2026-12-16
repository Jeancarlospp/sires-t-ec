// Historia de los datos iniciales (puro, sin base de datos).
//
// Genera, en orden cronológico, los eventos que llevaron a cada trámite de
// TRAMITES_INICIALES a su estado inicial. Así la bitácora cuenta la misma
// historia que los datos de demostración y la conciliación (CTL-27) no da
// falsas alarmas. Solo identificadores: sin datos personales (CTL-22).

import { EVENTOS } from "@/lib/contracts/eventos";
import { TRAMITES_INICIALES } from "@/lib/contracts/seed";
import { puedeTransicionar, type EstadoTramite } from "@/lib/contracts/tramite";
import { jsonCanonico, type DatosEvento } from "./cadena";

type Paso = [actorId: string, estado: EstadoTramite];

// Un trámite observado tres veces: OBSERVADA y de vuelta a EN_VERIFICACION.
const observaciones = (verificador: string, estudiante: string): Paso[] =>
  Array.from({ length: 3 }, (): Paso[] => [
    [verificador, "OBSERVADA"],
    [estudiante, "EN_VERIFICACION"],
  ]).flat();

const HISTORIAS: Record<string, Paso[]> = {
  "est.carla": [["est.carla", "ENVIADA"]],
  "est.elena": [
    ["est.elena", "ENVIADA"],
    ["verificador1", "EN_VERIFICACION"],
    ...observaciones("verificador1", "est.elena"),
  ],
  // La firma (TITULO_FIRMADO) va entre APROBADA y TITULO_EMITIDO; se inserta abajo.
  "est.fabian": [
    ["est.fabian", "ENVIADA"],
    ["verificador1", "EN_VERIFICACION"],
    ["verificador1", "APROBADA"],
    ["firmante1", "TITULO_EMITIDO"],
  ],
  "est.gaby": [
    ["est.gaby", "ENVIADA"],
    ["ente.mixto", "EN_VERIFICACION"],
    ["ente.mixto", "APROBADA"],
  ],
  // Sin aprobación ni firma: su título "huérfano" (lo tiene el stub de emisión)
  // debe aparecer en la conciliación como TITULO_SIN_APROBACION y FIRMA_SIN_EVENTO.
  "est.hugo": [
    ["est.hugo", "ENVIADA"],
    ["verificador1", "EN_VERIFICACION"],
    ["verificador1", "OBSERVADA"],
    ["verificador1", "CERRADA"],
  ],
};

export function historialInicial(): DatosEvento[] {
  const eventos: DatosEvento[] = [];
  // Fechas ISO crecientes de noviembre de 2026: un evento cada 17 minutos desde el día 2.
  const inicio = Date.UTC(2026, 10, 2, 14, 0, 0);
  const siguienteFecha = () => new Date(inicio + eventos.length * 17 * 60_000).toISOString();

  for (const [usuarioId, pasos] of Object.entries(HISTORIAS)) {
    const tramite = TRAMITES_INICIALES.find((t) => t.usuarioId === usuarioId);
    if (!tramite) throw new Error(`No hay trámite inicial para ${usuarioId}`);

    let de: EstadoTramite | null = null;
    for (const [actorId, a] of pasos) {
      if (de !== null && !puedeTransicionar(de, a)) {
        throw new Error(`Transición no válida en el historial de ${usuarioId}: ${de} -> ${a}`);
      }
      if (a === "TITULO_EMITIDO") {
        eventos.push({
          tramiteId: tramite.id,
          tipo: EVENTOS.TITULO_FIRMADO,
          actorId,
          resultado: "ok",
          origen: "seed",
          datos: jsonCanonico({}),
          creadoEn: siguienteFecha(),
        });
      }
      eventos.push({
        tramiteId: tramite.id,
        tipo: EVENTOS.ESTADO_CAMBIADO,
        actorId,
        resultado: "ok",
        origen: "seed",
        datos: jsonCanonico({ de, a }),
        creadoEn: siguienteFecha(),
      });
      de = a;
    }
    if (de !== tramite.estado) {
      throw new Error(`El historial de ${usuarioId} termina en ${de}, pero el trámite está en ${tramite.estado}`);
    }
  }
  return eventos;
}
