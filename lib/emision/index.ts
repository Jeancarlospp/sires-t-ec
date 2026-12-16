// STUB de Fase 0: datos fijos en memoria. Lo reemplaza Solano en su rama; la firma del puerto no cambia.
import type { DocumentoEmitido, PuertoEmision, TituloConciliar } from "@/lib/contracts/puertos";
import { TRAMITES_INICIALES } from "@/lib/contracts/seed";

function tramiteDe(usuarioId: string): string {
  const t = TRAMITES_INICIALES.find((x) => x.usuarioId === usuarioId);
  if (!t) throw new Error(`El seed no tiene trámite de ${usuarioId}`);
  return t.id;
}

const TRAMITE_FABIAN = tramiteDe("est.fabian");
const TRAMITE_HUGO = tramiteDe("est.hugo");
const SHA256_FIJO = "a".repeat(64);

const DOCUMENTOS: DocumentoEmitido[] = [
  {
    id: "00000000-0000-4000-8000-0000000000a1", tramiteId: TRAMITE_FABIAN, tipo: "ACTA",
    numero: null, sha256: SHA256_FIJO, firmado: true, firmadoPor: "firmante1",
  },
  {
    id: "00000000-0000-4000-8000-0000000000a2", tramiteId: TRAMITE_FABIAN, tipo: "TITULO",
    numero: "TIT-2026-000001", sha256: SHA256_FIJO, firmado: true, firmadoPor: "firmante1",
  },
  // Título huérfano (ver listarParaConciliar): su trámite nunca fue aprobado.
  {
    id: "00000000-0000-4000-8000-0000000000a3", tramiteId: TRAMITE_HUGO, tipo: "TITULO",
    numero: "TIT-2026-000002", sha256: SHA256_FIJO, firmado: true, firmadoPor: "firmante1",
  },
];

export const emision: PuertoEmision = {
  async documentosDe(tramiteId: string): Promise<DocumentoEmitido[]> {
    return DOCUMENTOS.filter((d) => d.tramiteId === tramiteId).map((d) => ({ ...d }));
  },

  async verificarIntegridad(documentoId: string) {
    const doc = DOCUMENTOS.find((d) => d.id === documentoId);
    const sha = doc ? doc.sha256 : SHA256_FIJO;
    return { integro: true, sha256Esperado: sha, sha256Actual: sha };
  },

  async listarParaConciliar(): Promise<TituloConciliar[]> {
    return [
      { tramiteId: TRAMITE_FABIAN, numeroTitulo: "TIT-2026-000001", firmadoPor: "firmante1", entregado: false },
      // Huérfano: simula una puerta trasera que la conciliación debe marcar (plan 7.5).
      // Su trámite (hugo) está CERRADA y nunca fue aprobado.
      { tramiteId: TRAMITE_HUGO, numeroTitulo: "TIT-2026-000002", firmadoPor: "firmante1", entregado: false },
    ];
  },
};
