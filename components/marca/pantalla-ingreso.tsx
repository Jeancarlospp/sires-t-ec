import Link from "next/link";
import { BandaGuilloche, Guilloche } from "./guilloche";
import { Logo } from "./logo";

/** Ingreso a pantalla dividida: panel de marca a la izquierda y formulario a la derecha. */
export function PantallaIngreso({
  etiqueta,
  titulo,
  texto,
  puntos,
  children,
  alterno,
}: {
  etiqueta: string;
  titulo: React.ReactNode;
  texto: string;
  puntos: string[];
  children: React.ReactNode;
  alterno: { texto: string; enlace: string; href: string };
}) {
  return (
    <main className="grid min-h-screen bg-papel lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-tinta p-12 text-white lg:flex lg:flex-col">
        <Guilloche className="pointer-events-none absolute -bottom-48 -left-40 size-[720px] opacity-20" colores={["var(--laton)", "oklch(0.8 0.08 200)", "var(--laton)"]} animado />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_0%,oklch(0.36_0.08_258/.9),transparent_60%)]" />
        <Link href="/" className="relative w-fit" aria-label="SIRES-T EC, inicio">
          <Logo claro />
        </Link>
        <div className="relative mt-auto max-w-md">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-laton">{etiqueta}</p>
          <h1 className="mt-4 font-display text-5xl leading-[1.05]">{titulo}</h1>
          <p className="mt-5 text-white/65">{texto}</p>
          <ul className="mt-8 space-y-3 text-sm text-white/80">
            {puntos.map((p) => (
              <li key={p} className="flex items-start gap-3">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-verificado/25 text-verificado">
                  <svg viewBox="0 0 12 12" className="size-3" aria-hidden fill="none"><path d="M2.5 6.2l2.2 2.2 4.8-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <BandaGuilloche className="relative mt-12 h-8 w-full text-laton/30" />
      </section>

      <section className="relative flex flex-col px-6 py-10 sm:px-12">
        <div className="flex items-center justify-between lg:justify-end">
          <Link href="/" className="lg:hidden" aria-label="SIRES-T EC, inicio"><Logo /></Link>
          <p className="text-sm text-muted-foreground">
            {alterno.texto}{" "}
            <Link href={alterno.href} className="font-medium text-tinta underline-offset-4 hover:underline">{alterno.enlace}</Link>
          </p>
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">{children}</div>
        <p className="text-center text-xs text-muted-foreground">
          ¿Problemas para ingresar? Escríbenos a Secretaría General, de lunes a viernes de 08:00 a 17:00.
        </p>
      </section>
    </main>
  );
}
