// STUB de Fase 0: datos fijos en memoria. Lo reemplaza Alex en su rama; la firma del puerto no cambia.
import { audit } from "@/lib/auditoria";
import type {
  EstadoSniese,
  HuellaRecibida,
  PuertoSniese,
  RegistroConciliar,
} from "@/lib/contracts/puertos";

interface Remision {
  tramiteId: string;
  numeroRegistro: string | null;
  fechaRegistro: string | null;
  pendiente: boolean;
}
interface EstadoSnieseMemoria {
  remisiones: Map<string, Remision>;
  huellas: HuellaRecibida[];
}

const g = globalThis as unknown as { __sires_sniese?: EstadoSnieseMemoria };
const estado: EstadoSnieseMemoria = (g.__sires_sniese ??= { remisiones: new Map(), huellas: [] });

export const sniese: PuertoSniese = {
  async remitir(tramiteId: string): Promise<void> {
    estado.remisiones.set(tramiteId, {
      tramiteId,
      numeroRegistro: null,
      fechaRegistro: null,
      pendiente: true,
    });
    // CTL-19: anclaje en cada remisión. Se guarda la huella de la bitácora como la recibió el SNIESE.
    const huella = await audit.huellaActual();
    if (huella) {
      estado.huellas.push({ secuencia: huella.secuencia, hash: huella.hash, recibidaEn: new Date().toISOString() });
    }
  },

  async estado(tramiteId: string): Promise<EstadoSniese> {
    const r = estado.remisiones.get(tramiteId);
    if (!r) return { numeroRegistro: null, fechaRegistro: null, pendiente: false };
    return { numeroRegistro: r.numeroRegistro, fechaRegistro: r.fechaRegistro, pendiente: r.pendiente };
  },

  async huellasRecibidas(): Promise<HuellaRecibida[]> {
    return estado.huellas.map((h) => ({ ...h }));
  },

  async listarParaConciliar(): Promise<RegistroConciliar[]> {
    return [...estado.remisiones.values()].map((r) => ({
      tramiteId: r.tramiteId,
      numeroRegistro: r.numeroRegistro,
    }));
  },
};
