"use client";

// Espacio de trabajo del Ente: menú lateral según los permisos de la cuenta (plan, sección 4).
// Ocultar un enlace es solo comodidad; cada ruta de la API vuelve a exigir el permiso en el
// servidor (CTL-06, CTL-14).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { iniciales, useSalir } from "@/components/encabezado";
import { Logo } from "@/components/marca/logo";
import { Guilloche } from "@/components/marca/guilloche";
import { menuPara } from "@/components/menu-ente";
import { RequiereSesion, useSesion } from "@/components/sesion";
import { cn } from "@/lib/utils";

const ETIQUETA_PERMISO: Record<string, string> = {
  verificar: "Revisión",
  emitir: "Firma",
  registrar: "Registro y entrega",
  auditar: "Auditoría",
};

function Marco({ children }: { children: React.ReactNode }) {
  const yo = useSesion();
  const ruta = usePathname();
  const { salir, saliendo } = useSalir("/ente/ingresar");
  const enlaces = [{ href: "/ente", etiqueta: "Resumen" }, ...menuPara(yo.permisos)];
  const nombre = yo.nombres ?? yo.usuarioId;

  return (
    <div className="min-h-screen bg-papel lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="relative flex flex-col overflow-hidden bg-tinta text-white lg:sticky lg:top-0 lg:h-screen">
        <Guilloche className="pointer-events-none absolute -bottom-40 -left-32 size-[420px] text-laton opacity-[0.12]" />
        <div className="relative px-5 py-5">
          <Link href="/ente" aria-label="Resumen"><Logo claro /></Link>
        </div>
        <p className="relative px-5 pb-2 pt-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40">Espacio de trabajo</p>
        <nav className="relative flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible">
          {enlaces.map((e) => {
            const activo = e.href === "/ente" ? ruta === "/ente" : ruta === e.href || ruta.startsWith(`${e.href}/`);
            return (
              <Link
                key={e.href}
                href={e.href}
                className={cn(
                  "group flex shrink-0 items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/65 transition hover:bg-white/5 hover:text-white",
                  activo && "bg-white/10 text-white",
                )}
              >
                <span className={cn("h-4 w-0.5 rounded-full bg-transparent", activo && "bg-laton")} />
                {e.etiqueta}
              </Link>
            );
          })}
        </nav>
        <div className="relative mt-auto hidden border-t border-white/10 p-4 lg:block">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-full bg-laton text-xs font-semibold text-tinta">{iniciales(nombre)}</span>
            <div className="espacio-trabajo min-w-0">
              <p className="truncate text-sm font-medium">{nombre}</p>
              <p className="truncate text-[11px] text-white/50">{yo.permisos.map((p) => ETIQUETA_PERMISO[p] ?? p).join(" · ")}</p>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] text-white/45">
            <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-verificado" />En línea</span>
            <button type="button" onClick={salir} disabled={saliendo} className="rounded-md border border-white/15 px-2.5 py-1 text-white/80 hover:border-white/40">
              Salir
            </button>
          </div>
        </div>
      </aside>
      <div className="espacio-trabajo min-w-0">
        <div className="flex items-center justify-end border-b bg-white/60 px-6 py-2 text-xs text-muted-foreground backdrop-blur lg:hidden">
          <button type="button" onClick={salir} disabled={saliendo} className="rounded-md border px-2.5 py-1">Salir</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function LayoutEnte({ children }: { children: React.ReactNode }) {
  const ruta = usePathname();
  if (ruta === "/ente/ingresar") return <>{children}</>;
  return (
    <RequiereSesion rol="ENTE" ingreso="/ente/ingresar">
      <Marco>{children}</Marco>
    </RequiereSesion>
  );
}
