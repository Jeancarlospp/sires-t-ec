"use client";

// Sesión en el navegador: solo para mostrar u ocultar la interfaz. La autorización real la hace
// el servidor en cada ruta con identidad.requireSession (CTL-06); esto no la reemplaza.
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect } from "react";
import { auth, codigoDe, type Rol, type Yo } from "@/lib/api";
import { Monograma } from "./marca/logo";
import { useCarga } from "./use-carga";

const ContextoSesion = createContext<Yo | null>(null);

export function useSesion(): Yo {
  const yo = useContext(ContextoSesion);
  if (!yo) throw new Error("useSesion fuera de <RequiereSesion>");
  return yo;
}

/** Muestra a sus hijos solo con una sesión del rol indicado; si no, lleva al ingreso. */
export function RequiereSesion({
  rol,
  ingreso,
  children,
}: {
  rol: Rol;
  ingreso: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const cargar = useCallback(() => auth.me(), []);
  const { datos, error, cargando } = useCarga(cargar);

  const sinSesion = !cargando && (codigoDe(error) === "NO_AUTENTICADO" || (datos && datos.rol !== rol));
  useEffect(() => {
    if (sinSesion) router.replace(ingreso);
  }, [sinSesion, router, ingreso]);

  if (cargando || sinSesion) {
    return (
      <div className="grid min-h-screen place-items-center bg-papel" role="status">
        <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
          <Monograma className="size-10 animate-pulse text-tinta" />
          Comprobando tu sesión…
        </div>
      </div>
    );
  }
  if (!datos) {
    return (
      <p className="p-6 text-sm text-red-700" role="alert">
        No se pudo comprobar tu sesión. Recarga la página.
      </p>
    );
  }
  return <ContextoSesion.Provider value={datos}>{children}</ContextoSesion.Provider>;
}
