"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { auth } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useSesion } from "./sesion";

export interface EnlaceMenu {
  href: string;
  etiqueta: string;
}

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
  const router = useRouter();
  const [saliendo, setSaliendo] = useState(false);

  async function salir() {
    setSaliendo(true);
    try {
      await auth.logout();
    } finally {
      router.replace(ingreso);
    }
  }

  return (
    <header className="border-b bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-6 py-3">
        <Link href={inicio} className="font-semibold tracking-tight">
          SIRES-T <span className="text-sky-700">EC</span>
        </Link>
        <nav className="flex flex-1 flex-wrap gap-1">
          {enlaces.map((e) => {
            const activo = ruta === e.href || ruta.startsWith(`${e.href}/`);
            return (
              <Link
                key={e.href}
                href={e.href}
                className={cn(
                  "rounded-md px-2.5 py-1.5 text-sm hover:bg-neutral-100",
                  activo && "bg-neutral-100 font-medium",
                )}
              >
                {e.etiqueta}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2">
          {extra}
          <span className="text-muted-foreground hidden text-sm sm:inline">{yo.nombres ?? yo.usuarioId}</span>
          <button
            type="button"
            onClick={salir}
            disabled={saliendo}
            className="rounded-md border px-2.5 py-1.5 text-sm hover:bg-neutral-100 disabled:opacity-50"
          >
            Salir
          </button>
        </div>
      </div>
    </header>
  );
}
