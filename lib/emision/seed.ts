import { and, eq } from "drizzle-orm";
import { CUENTAS_ENTE, TRAMITES_INICIALES } from "@/lib/contracts/seed";
import { db } from "@/lib/db";
import { cifradoDisponible, crearParCifrado, firmarHuella } from "./firma";
import { existeEmision, guardarDocumentos } from "./index";
import { bloquear, siguienteNumero } from "./repositorio";
import { certificadosFirma, firmasEmision } from "./schema";

export async function seed(): Promise<void> {
  if (process.env.DEMO_MODE !== "true") return;
  if (!cifradoDisponible()) {
    console.warn("[emision] Seed omitido hasta que esté disponible el cifrado de claves y archivos.");
    return;
  }

  await db.transaction(async (tx) => {
    await bloquear(tx, "numeracion");
    for (const cuenta of CUENTAS_ENTE.filter((c) => c.permisos.includes("emitir"))) {
      const [existente] = await tx.select({ id: certificadosFirma.id })
        .from(certificadosFirma).where(eq(certificadosFirma.usuarioId, cuenta.usuarioId));
      if (existente) continue;
      const vencido = cuenta.certificado === "vencido";
      await tx.insert(certificadosFirma).values({
        usuarioId: cuenta.usuarioId,
        ...await crearParCifrado(),
        vigenteDesde: new Date(vencido ? "2024-01-01T00:00:00Z" : "2025-01-01T00:00:00Z"),
        vigenteHasta: new Date(vencido ? "2025-01-01T00:00:00Z" : "2035-01-01T00:00:00Z"),
      });
    }

    const [firmante] = await tx.select().from(certificadosFirma).where(and(
      eq(certificadosFirma.usuarioId, "firmante1"), eq(certificadosFirma.revocado, false),
    ));
    if (!firmante) return;

    const fecha = new Date("2026-11-02T15:00:00Z");
    for (const usuarioId of ["est.fabian", "est.hugo"]) {
      const tramite = TRAMITES_INICIALES.find((t) => t.usuarioId === usuarioId);
      if (!tramite || await existeEmision(tx, tramite.id)) continue;
      const numero = await siguienteNumero(tx, fecha);
      const docs = await guardarDocumentos(tx, tramite, numero, usuarioId === "est.hugo" ? ["TITULO"] : ["ACTA", "TITULO"]);
      // Auditoría siembra la historia de Fabián. El título huérfano de Hugo se deja sin evento para E8.
      for (const doc of docs) {
        await tx.insert(firmasEmision).values({
          documentoId: doc.id, certificadoId: firmante.id, firmadoPor: firmante.usuarioId, firmadoEn: fecha,
          jws: await firmarHuella(doc.sha256, firmante.id, firmante.clavePrivadaCifrada),
        });
      }
    }
  });
}
