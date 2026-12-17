"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface EstadoCarga<T> {
  datos: T | null;
  error: unknown;
  cargando: boolean;
}

/**
 * Carga datos de la API al montar y ofrece recargar. `cargar` debe ser estable (useCallback).
 * Ignora respuestas que llegan después de una carga más nueva.
 */
export function useCarga<T>(cargar: () => Promise<T>) {
  const [estado, setEstado] = useState<EstadoCarga<T>>({ datos: null, error: null, cargando: true });
  const turno = useRef(0);

  const recargar = useCallback(async () => {
    const mio = ++turno.current;
    setEstado((e) => ({ ...e, cargando: true }));
    try {
      const datos = await cargar();
      if (mio === turno.current) setEstado({ datos, error: null, cargando: false });
    } catch (error) {
      if (mio === turno.current) setEstado({ datos: null, error, cargando: false });
    }
  }, [cargar]);

  // El estado cambia en el callback de la promesa, no de forma síncrona dentro del efecto.
  useEffect(() => {
    void Promise.resolve().then(recargar);
  }, [recargar]);

  return { ...estado, recargar };
}
