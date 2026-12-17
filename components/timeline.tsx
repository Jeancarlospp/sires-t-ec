import { INFO_ESTADO } from "@/components/estado-badge";
import type { EstadoTramite } from "@/lib/contracts/tramite";

export interface PasoTimeline {
  id: string;
  de: string | null;
  a: string;
  creadoEn: string;
  conMotivo?: boolean;
}

const formato = new Intl.DateTimeFormat("es-EC", { dateStyle: "medium", timeStyle: "short" });

export function fechaHora(iso: string): string {
  const fecha = new Date(iso);
  return Number.isNaN(fecha.getTime()) ? iso : formato.format(fecha);
}

function etiqueta(estado: string): string {
  return INFO_ESTADO[estado as EstadoTramite]?.etiqueta ?? estado;
}

/** Historial del trámite con fecha y hora de cada cambio (RF-25). El más reciente arriba. */
export function Timeline({ pasos }: { pasos: PasoTimeline[] }) {
  if (pasos.length === 0) {
    return <p className="text-muted-foreground text-sm">Sin movimientos todavía.</p>;
  }
  const ordenados = [...pasos].sort((x, y) => y.creadoEn.localeCompare(x.creadoEn));
  return (
    <ol className="relative space-y-4 border-l border-neutral-200 pl-5">
      {ordenados.map((p, i) => (
        <li key={p.id} className="relative">
          <span
            className={`absolute -left-[26px] top-1 size-3 rounded-full ring-4 ring-white ${
              i === 0 ? "bg-sky-600" : "bg-neutral-300"
            }`}
            aria-hidden
          />
          <p className="text-sm font-medium">
            {p.de ? `${etiqueta(p.de)} → ${etiqueta(p.a)}` : `Solicitud ${etiqueta(p.a).toLowerCase()}`}
          </p>
          <p className="text-muted-foreground text-xs">
            {fechaHora(p.creadoEn)}
            {p.conMotivo ? " · con motivo registrado" : ""}
          </p>
        </li>
      ))}
    </ol>
  );
}
