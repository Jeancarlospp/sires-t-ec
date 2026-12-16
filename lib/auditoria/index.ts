// Puerto de auditoría: bitácora encadenada en PostgreSQL (CTL-19).
import type { EventoNuevo, Huella, PuertoAuditoria } from "@/lib/contracts/puertos";
import { insertarEvento, ultimaHuella } from "./repositorio";

export const audit: PuertoAuditoria = {
  async emit(e: EventoNuevo): Promise<void> {
    // Si falla, el error se propaga: si no queda rastro, la acción no debe seguir.
    await insertarEvento(e);
  },

  async huellaActual(): Promise<Huella | null> {
    return ultimaHuella();
  },
};
