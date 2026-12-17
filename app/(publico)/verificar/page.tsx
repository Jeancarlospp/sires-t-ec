import type { Metadata } from "next";
import Link from "next/link";
import { Guilloche } from "@/components/marca/guilloche";
import { Logo } from "@/components/marca/logo";
import { Verificador } from "./verificador";

export const metadata: Metadata = { title: "Validar un título" };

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
          <p className="text-sm font-semibold text-laton">Validación de títulos</p>
          <h1 className="mt-3 max-w-2xl font-display text-5xl leading-[1.05]">Comprueba en segundos si un título es auténtico.</h1>
          <p className="mt-4 max-w-xl text-white/65">
            Sube el PDF que te entregó el graduado y te diremos si está registrado en el SNIESE.
            El archivo no se envía ni se guarda: se revisa en tu propio equipo.
          </p>
        </div>
      </header>
      <main className="relative mx-auto -mt-16 max-w-5xl px-6 pb-20">
        <Verificador />
      </main>
    </div>
  );
}
