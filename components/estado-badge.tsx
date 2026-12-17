import { cn } from "@/lib/utils";
import type { EstadoTramite } from "@/lib/contracts/tramite";

type Tono = "info" | "espera" | "alerta" | "ok" | "fin" | "error";

interface InfoEstado {
  etiqueta: string;
  tono: Tono;
  /** Qué sigue, dicho al estudiante (RF-25). */
  siguientePaso: string;
}

export const INFO_ESTADO: Record<EstadoTramite, InfoEstado> = {
  ENVIADA: { etiqueta: "Recibida", tono: "info", siguientePaso: "Secretaría General revisará tu solicitud." },
  EN_VERIFICACION: { etiqueta: "En revisión", tono: "info", siguientePaso: "Secretaría está revisando tus datos, documentos y requisitos." },
  OBSERVADA: { etiqueta: "Requiere corrección", tono: "alerta", siguientePaso: "Responde las observaciones y reenvía tu solicitud." },
  ATENCION_PRESENCIAL: { etiqueta: "Atención presencial", tono: "alerta", siguientePaso: "Agotaste los intentos en línea. Acércate a Secretaría General." },
  CERRADA: { etiqueta: "Cerrada", tono: "error", siguientePaso: "El trámite terminó sin título. Puedes iniciar uno nuevo." },
  APROBADA: { etiqueta: "Aprobada", tono: "ok", siguientePaso: "Se generará y firmará tu título." },
  TITULO_EMITIDO: { etiqueta: "Título emitido", tono: "ok", siguientePaso: "Tu título está firmado. Ahora se enviará al SNIESE para su registro." },
  REMITIDA_SNIESE: { etiqueta: "Enviada al SNIESE", tono: "espera", siguientePaso: "Esperando el registro oficial en el SNIESE." },
  OBSERVADA_SNIESE: { etiqueta: "Observada por el SNIESE", tono: "alerta", siguientePaso: "La universidad corrige lo que pidió el SNIESE. No necesitas hacer nada." },
  REGISTRADA: { etiqueta: "Registrada", tono: "ok", siguientePaso: "Tu título está registrado. Pronto se habilitará la entrega." },
  LISTA_PARA_ENTREGA: { etiqueta: "Lista para entrega", tono: "ok", siguientePaso: "Descarga tu título y confirma que lo recibiste." },
  ENTREGADA: { etiqueta: "Entregada", tono: "ok", siguientePaso: "Confirma la recepción de tu título." },
  FINALIZADA: { etiqueta: "Finalizada", tono: "fin", siguientePaso: "Trámite completo. Tu título es válido y está registrado." },
};

const CLASES: Record<Tono, string> = {
  info: "bg-sky-50 text-sky-800 ring-sky-200",
  espera: "bg-violet-50 text-violet-800 ring-violet-200",
  alerta: "bg-amber-50 text-amber-900 ring-amber-200",
  ok: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  fin: "bg-neutral-100 text-neutral-800 ring-neutral-300",
  error: "bg-red-50 text-red-800 ring-red-200",
};

export function EstadoBadge({ estado, className }: { estado: EstadoTramite; className?: string }) {
  const info = INFO_ESTADO[estado];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap",
        CLASES[info?.tono ?? "fin"],
        className,
      )}
    >
      {info?.etiqueta ?? estado}
    </span>
  );
}
