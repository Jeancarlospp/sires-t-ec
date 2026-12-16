import { sql } from "@/lib/db";
import { recalcularCadena } from "./cadena";
import { historialInicial } from "./historial";

// La historia de los datos iniciales la escribe solo este seed: los seeds de
// tramites y emision no deben emitir eventos de esos datos. Va al final del
// orden de seeds (scripts/db/seed.ts).
export async function seed(): Promise<void> {
  await sql.begin(async (tx) => {
    const [{ total }] = await tx<{ total: number }[]>`SELECT count(*)::int AS total FROM auditoria.eventos`;
    if (total > 0) return;
    for (const e of recalcularCadena(historialInicial())) {
      await tx`
        INSERT INTO auditoria.eventos
          (secuencia, tramite_id, tipo, actor_id, resultado, origen, datos, creado_en, prev_hash, hash)
        VALUES
          (${e.secuencia}, ${e.tramiteId}, ${e.tipo}, ${e.actorId}, ${e.resultado}, ${e.origen},
           ${e.datos}, ${e.creadoEn}, ${e.prevHash}, ${e.hash})`;
    }
  });
}
