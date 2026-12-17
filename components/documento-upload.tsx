"use client";

import { useId, useState } from "react";
import { ACCEPT, revisarArchivo, tamanoLegible } from "@/lib/api/archivos";

/**
 * Selector de un documento. Revisa tipo y tamaño en el navegador para avisar pronto; el servidor
 * vuelve a revisar el contenido real y puede rechazarlo (CTL-10, ARCHIVO_RECHAZADO).
 */
export function DocumentoUpload({
  etiqueta,
  obligatorio = false,
  archivo,
  onCambio,
  deshabilitado = false,
}: {
  etiqueta: string;
  obligatorio?: boolean;
  archivo: File | null;
  onCambio: (archivo: File | null) => void;
  deshabilitado?: boolean;
}) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="rounded-lg border border-dashed border-neutral-300 p-4">
      <label htmlFor={id} className="flex flex-col gap-1 text-sm font-medium">
        <span>
          {etiqueta}
          {obligatorio ? <span className="text-red-600"> *</span> : null}
        </span>
        <span className="text-muted-foreground text-xs font-normal">PDF, JPG o PNG, máximo 5 MB.</span>
      </label>
      <input
        id={id}
        type="file"
        accept={ACCEPT}
        disabled={deshabilitado}
        className="mt-2 block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-neutral-900 file:px-3 file:py-1.5 file:text-sm file:text-white hover:file:bg-neutral-700"
        onChange={(ev) => {
          const elegido = ev.target.files?.[0] ?? null;
          if (!elegido) {
            setError(null);
            onCambio(null);
            return;
          }
          const motivo = revisarArchivo(elegido);
          setError(motivo);
          onCambio(motivo ? null : elegido);
          if (motivo) ev.target.value = "";
        }}
      />
      {archivo ? (
        <p className="mt-2 text-xs text-emerald-700">
          {archivo.name} · {tamanoLegible(archivo.size)}
        </p>
      ) : null}
      {error ? (
        <p className="mt-2 text-xs text-red-700" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
