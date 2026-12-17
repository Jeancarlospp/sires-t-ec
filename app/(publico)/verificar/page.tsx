import type { Metadata } from "next";
import Link from "next/link";
import { Guilloche } from "@/components/marca/guilloche";
import { Logo } from "@/components/marca/logo";
import { Verificador } from "./verificador";

export const metadata: Metadata = { title: "Verificar un título" };

export default function PaginaVerificar() {
  return (
    <div className="min-h-screen bg-papel">
      <header className="relative overflow-hidden bg-tinta text-white">
        <Guilloche className="pointer-events-none absolute -right-32 -top-40 size-[560px] opacity-15" colores={["var(--laton)", "oklch(0.8 0.08 200)", "var(--laton)"]} />
        <div className="relative mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
          <Link href="/" aria-label="SIRES-T EC, inicio"><Logo claro /></Link>
          <Link href="/ingresar" className="rounded-full border border-white/20 px-4 py-2 text-sm text-white/85 hover:border-white/50">
            Portal del graduado
          </Link>
        </div>
        <div className="relative mx-auto max-w-5xl px-6 pb-28 pt-10">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-laton">Verificación pública</p>
          <h1 className="mt-3 max-w-2xl font-display text-5xl leading-[1.05]">Comprueba la autenticidad de un título en segundos.</h1>
          <p className="mt-4 max-w-xl text-white/65">
            Calculamos la huella SHA-256 del PDF en tu navegador y la contrastamos con el registro del SNIESE.
            El archivo nunca sale de tu equipo.
          </p>
        </div>
      </header>
      <main className="relative mx-auto -mt-16 max-w-5xl px-6 pb-20">
        <Verificador />
      </main>
    </div>
  );
}
