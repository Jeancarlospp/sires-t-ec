// STUB de Fase 0: datos fijos en memoria. Lo reemplaza Kenned en su rama; la firma del puerto no cambia.
import type { EventoNuevo, Huella, PuertoAuditoria } from "@/lib/contracts/puertos";

interface EventoGuardado extends EventoNuevo {
  secuencia: number;
}
interface EstadoAuditoria {
  eventos: EventoGuardado[];
}

const g = globalThis as unknown as { __sires_auditoria?: EstadoAuditoria };
const estado: EstadoAuditoria = (g.__sires_auditoria ??= { eventos: [] });

export const audit: PuertoAuditoria = {
  async emit(e: EventoNuevo): Promise<void> {
    const secuencia = estado.eventos.length + 1;
    estado.eventos.push({ ...e, secuencia });
    console.info(
      `[auditoria] #${secuencia} ${e.tipo} actor=${e.actorId ?? "-"} resultado=${e.resultado} tramite=${e.tramiteId ?? "-"}`,
    );
  },

  async huellaActual(): Promise<Huella | null> {
    if (estado.eventos.length === 0) return null;
    return { secuencia: estado.eventos.length, hash: "0".repeat(64) };
  },
};
