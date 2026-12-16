// STUB de Fase 0: datos fijos en memoria. Lo reemplaza Andrea en su rama; la firma del puerto no cambia.
import type { PuertoNotificaciones } from "@/lib/contracts/puertos";

export const notificaciones: PuertoNotificaciones = {
  async enviar({ usuarioId, tipo, tramiteId }): Promise<void> {
    // Solo identificadores: sin datos sensibles ni adjuntos (RF-26).
    console.info(`[notificaciones] tipo=${tipo} usuario=${usuarioId} tramite=${tramiteId}`);
  },
};
