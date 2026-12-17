"use client";

// Resumen del Ente: accesos según los permisos de la cuenta.
import Link from "next/link";
import { TituloPagina } from "@/components/marca/titulo-pagina";
import { menuPara } from "@/components/menu-ente";
import { useSesion } from "@/components/sesion";

const NUMERO = ["01", "02", "03", "04"];

export default function InicioEnte() {
  const yo = useSesion();
  const accesos = menuPara(yo.permisos);
  const hora = new Date().getHours();
  const saludo = hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";

  return (
    <main className="mx-auto max-w-6xl space-y-10 px-6 py-10 lg:px-10">
      <TituloPagina
        etiqueta="Resumen"
        titulo={`${saludo}, ${yo.nombres?.split(" ")[0] ?? yo.usuarioId}`}
        texto="Cada acción que realices queda firmada a tu nombre en la bitácora encadenada."
      />
      {accesos.length === 0 ? (
        <p className="rounded-xl border bg-white p-6 text-sm">Tu cuenta no tiene funciones asignadas. Contacta a la administración del sistema.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {accesos.map((a, i) => (
            <Link
              key={a.href}
              href={a.href}
              className="group relative overflow-hidden rounded-2xl border bg-white p-6 transition hover:-translate-y-0.5 hover:border-tinta/20 hover:shadow-xl hover:shadow-tinta/5"
            >
              <span className="font-display text-4xl text-laton">{NUMERO[i]}</span>
              <h2 className="mt-3 text-lg font-semibold text-tinta">{a.etiqueta}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{a.descripcion}</p>
              <span className="mt-5 inline-flex items-center gap-1 text-sm font-medium text-tinta">
                Abrir
                <svg viewBox="0 0 16 16" className="size-4 transition group-hover:translate-x-0.5" aria-hidden fill="none"><path d="M3 8h10m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </span>
            </Link>
          ))}
        </div>
      )}
      <section className="grid gap-4 rounded-2xl bg-tinta p-6 text-white sm:grid-cols-3">
        {[
          ["Segundo factor", "Activo en esta sesión"],
          ["Inactividad", "Cierre automático a los 15 min"],
          ["Separación de funciones", "Quien aprueba no firma"],
        ].map(([t, d]) => (
          <div key={t} className="flex items-start gap-3">
            <span className="mt-1 size-2 shrink-0 rounded-full bg-verificado" />
            <div>
              <p className="text-sm font-medium">{t}</p>
              <p className="text-xs text-white/55">{d}</p>
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
