"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { auth } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Logo } from "./marca/logo";
import { useSesion } from "./sesion";

export interface EnlaceMenu {
  href: string;
  etiqueta: string;
}

export function iniciales(nombre: string) {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function useSalir(ingreso: string) {
  const router = useRouter();
  const [saliendo, setSaliendo] = useState(false);
  async function salir() {
    setSaliendo(true);
    try {
      await auth.logout();
    } catch {
      // La cookie se borra igual al volver al ingreso; el servidor ya no acepta la sesión revocada.
    } finally {
      router.replace(ingreso);
    }
  }
  return { salir, saliendo };
}

/** Cabecera del portal del graduado. */
export function Encabezado({
  inicio,
  ingreso,
  enlaces,
  extra,
}: {
  inicio: string;
  ingreso: string;
  enlaces: EnlaceMenu[];
  extra?: React.ReactNode;
}) {
  const yo = useSesion();
  const ruta = usePathname();
  const { salir, saliendo } = useSalir(ingreso);
  const nombre = yo.nombres ?? yo.usuarioId;

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-tinta text-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-8 gap-y-2 px-6 py-3">
        <Link href={inicio} aria-label="Inicio">
          <Logo claro />
        </Link>
        <nav className="flex flex-1 flex-wrap gap-1">
          {enlaces.map((e) => {
            const activo = ruta === e.href || ruta.startsWith(`${e.href}/`);
            return (
              <Link
                key={e.href}
                href={e.href}
                className={cn(
                  "relative rounded-full px-3.5 py-1.5 text-sm text-white/70 transition hover:text-white",
                  activo && "bg-white/10 text-white",
                )}
              >
                {e.etiqueta}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-3">
          {extra}
          <span className="hidden items-center gap-2 sm:flex">
            <span className="grid size-8 place-items-center rounded-full bg-laton text-xs font-semibold text-tinta">{iniciales(nombre)}</span>
            <span className="text-sm text-white/80">{nombre}</span>
          </span>
          <button
            type="button"
            onClick={salir}
            disabled={saliendo}
            className="rounded-full border border-white/20 px-3.5 py-1.5 text-sm text-white/85 transition hover:border-white/50 disabled:opacity-50"
          >
            Salir
          </button>
        </div>
      </div>
    </header>
  );
}
