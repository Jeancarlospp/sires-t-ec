"use client";

// Avisos en la aplicación (RF-26). El correo lo envía el módulo de notificaciones; aquí solo se
// listan. Los avisos traen identificadores y tipo, nunca datos personales.
import Link from "next/link";
import { useCallback, useState } from "react";
import { INFO_ESTADO } from "@/components/estado-badge";
import { fechaHora } from "@/components/timeline";
import { notificacionesApi, type EstadoTramite, type Notificacion } from "@/lib/api";
import { useCarga } from "./use-carga";

function texto(n: Notificacion): string {
  const estado = n.tipo.replace(/^estado\./, "") as EstadoTramite;
  if (INFO_ESTADO[estado]) return `Tu trámite pasó a «${INFO_ESTADO[estado].etiqueta}»`;
  if (n.tipo.includes("observ")) return "Tienes una observación nueva";
  return "Tu trámite tiene una novedad";
}

export function Notificaciones() {
  const [abierto, setAbierto] = useState(false);
  const cargar = useCallback(() => notificacionesApi.listar(), []);
  const { datos } = useCarga(cargar);
  const lista = datos ?? [];
  const pendientes = lista.filter((n) => !n.leida).length;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        aria-label={`Avisos${pendientes ? `: ${pendientes} sin leer` : ""}`}
        className="relative rounded-md px-2 py-1.5 text-sm hover:bg-neutral-100"
      >
        Avisos
        {pendientes > 0 ? (
          <span className="ml-1 rounded-full bg-sky-600 px-1.5 text-xs text-white">{pendientes}</span>
        ) : null}
      </button>
      {abierto ? (
        <div className="absolute right-0 z-20 mt-2 w-80 rounded-lg border bg-white p-2 shadow-lg">
          {lista.length === 0 ? (
            <p className="text-muted-foreground p-2 text-sm">No tienes avisos.</p>
          ) : (
            <ul className="max-h-80 space-y-1 overflow-auto">
              {lista.map((n) => (
                <li key={n.id}>
                  <Link
                    href={`/tramite/${n.tramiteId}`}
                    onClick={() => setAbierto(false)}
                    className="block rounded-md p-2 text-sm hover:bg-neutral-50"
                  >
                    <span className={n.leida ? "" : "font-medium"}>{texto(n)}</span>
                    <span className="text-muted-foreground block text-xs">{fechaHora(n.creadaEn)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
