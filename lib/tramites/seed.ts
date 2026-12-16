// Datos de prueba del módulo de trámites (plan 7.5). Solo identificadores en la bitácora.
import { sql } from "drizzle-orm";
import { audit } from "@/lib/auditoria";
import { EVENTOS } from "@/lib/contracts/eventos";
import { TRAMITES_INICIALES } from "@/lib/contracts/seed";
import { db } from "@/lib/db";
import { contadorTabla, tramiteTabla } from "./schema";

export async function seed(): Promise<void> {
  for (const t of TRAMITES_INICIALES) {
    await db
      .insert(tramiteTabla)
      .values({
        id: t.id,
        codigo: t.codigo,
        usuarioId: t.usuarioId,
        estudianteId: t.estudianteId,
        carreraId: t.carreraId,
        estado: t.estado,
        intentos: t.intentos,
        aprobadoPor: t.aprobadoPor,
      })
      .onConflictDoNothing({ target: tramiteTabla.id });
  }

  // El correlativo arranca donde terminan los códigos del seed: el primer
  // trámite nuevo es SIR-2026-000006 (RF-07).
  await db
    .insert(contadorTabla)
    .values({ nombre: "codigo", valor: TRAMITES_INICIALES.length })
    .onConflictDoUpdate({
      target: contadorTabla.nombre,
      set: {
        valor: sql`greatest(${contadorTabla.valor}, ${TRAMITES_INICIALES.length})`,
      },
    });

  // Convención de la bitácora: hasta los datos iniciales dejan constancia de
  // cómo llegaron a su estado, para que la conciliación no los marque como
  // cambiados por fuera de la aplicación.
  for (const t of TRAMITES_INICIALES) {
    await audit.emit({
      tramiteId: t.id,
      tipo: EVENTOS.ESTADO_CAMBIADO,
      actorId: null,
      resultado: "ok",
      origen: "seed",
      datos: { de: null, a: t.estado },
    });
  }
}
