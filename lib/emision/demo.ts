import type { DocumentoEmitido } from "@/lib/contracts/puertos";
import { TRAMITES_INICIALES } from "@/lib/contracts/seed";

export function emisionEnMemoria() {
  return process.env.NODE_ENV !== "production" && !process.env.DATABASE_URL;
}

// Conserva la consulta de datos ficticios del contrato cuando el entorno de desarrollo
// no tiene base configurada. La descarga y la firma requieren archivos reales.
export function documentosDemo(tramiteId?: string): DocumentoEmitido[] {
  return TRAMITES_INICIALES.flatMap((t): DocumentoEmitido[] => {
    if (tramiteId && t.id !== tramiteId) return [];
    const tipos = t.usuarioId === "est.fabian" ? ["ACTA", "TITULO"] as const
      : t.usuarioId === "est.hugo" ? ["TITULO"] as const : [];
    return tipos.map((tipo) => {
      const sufijo = tipo === "ACTA" ? "a1" : t.usuarioId === "est.fabian" ? "a2" : "a3";
      return {
        id: "00000000-0000-4000-8000-0000000000" + sufijo,
        tramiteId: t.id,
        tipo,
        numero: tipo === "ACTA" ? null : t.usuarioId === "est.fabian" ? "TIT-2026-000001" : "TIT-2026-000002",
        sha256: "a".repeat(64),
        firmado: true,
        firmadoPor: "firmante1",
      };
    });
  });
}
