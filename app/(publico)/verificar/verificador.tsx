"use client";

// Verificación pública (RF-31): la huella se calcula con Web Crypto en el navegador y solo esa
// huella viaja al servidor. Sin la huella exacta no se puede consultar ni enumerar ningún título.
import { useState } from "react";
import { Sello } from "@/components/marca/sello";
import { type ConsultaSniese, mensajeDe, snieseApi } from "@/lib/api";
import { cn } from "@/lib/utils";

async function huellaDe(archivo: File): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await archivo.arrayBuffer());
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

const MAX_BYTES = 10 * 1024 * 1024;

function fechaLarga(iso: string) {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d)).toLocaleDateString("es-EC", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export function Verificador() {
  const [arrastrando, setArrastrando] = useState(false);
  const [nombre, setNombre] = useState<string | null>(null);
  const [huella, setHuella] = useState("");
  const [resultado, setResultado] = useState<ConsultaSniese | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function consultar(sha: string) {
    setCargando(true);
    setError(null);
    setResultado(null);
    try {
      setResultado(await snieseApi.consulta(sha));
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setCargando(false);
    }
  }

  async function elegir(archivo: File | undefined) {
    if (!archivo) return;
    if (archivo.size > MAX_BYTES) {
      setError("El archivo es demasiado grande para ser un título emitido por SIRES-T EC.");
      return;
    }
    setNombre(archivo.name);
    const sha = await huellaDe(archivo);
    setHuella(sha);
    await consultar(sha);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
      <section className="rounded-2xl border bg-white p-6 shadow-xl shadow-tinta/5 sm:p-8">
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setArrastrando(true);
          }}
          onDragLeave={() => setArrastrando(false)}
          onDrop={(e) => {
            e.preventDefault();
            setArrastrando(false);
            void elegir(e.dataTransfer.files[0]);
          }}
          className={cn(
            "trama-seguridad flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition",
            arrastrando ? "border-laton bg-laton-suave" : "border-border hover:border-tinta/40",
          )}
        >
          <svg viewBox="0 0 48 48" className="size-12 text-tinta" aria-hidden fill="none">
            <path d="M14 6h14l10 10v24a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z" stroke="currentColor" strokeWidth="2" />
            <path d="M28 6v10h10" stroke="currentColor" strokeWidth="2" />
            <path d="M18 30l4 4 8-9" stroke="var(--verificado)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <p className="mt-4 font-medium text-tinta">{cargando ? "Revisando el documento…" : nombre ?? "Arrastra aquí el PDF del título"}</p>
          <p className="mt-1 text-sm text-muted-foreground">o haz clic para elegirlo desde tu equipo</p>
          <input type="file" accept="application/pdf" className="sr-only" onChange={(e) => void elegir(e.target.files?.[0])} />
        </label>

        <details className="group mt-6">
          <summary className="cursor-pointer list-none text-sm text-muted-foreground hover:text-tinta">
            ¿Tienes el código de validación en lugar del PDF? <span className="font-medium text-tinta underline-offset-4 group-open:hidden hover:underline">Escríbelo aquí</span>
          </summary>
        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            void consultar(huella.trim().toLowerCase());
          }}
        >
          <label htmlFor="huella" className="text-sm font-medium text-tinta">
            Código de validación
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="huella"
              value={huella}
              onChange={(e) => setHuella(e.target.value)}
              placeholder="Código de 64 caracteres que aparece en el portal del graduado"
              maxLength={64}
              spellCheck={false}
              className="h-11 min-w-0 flex-1 rounded-lg border bg-papel px-3 font-mono text-xs text-tinta outline-none focus:border-tinta/50"
            />
            <button
              type="submit"
              disabled={cargando || !/^[0-9a-fA-F]{64}$/.test(huella.trim())}
              className="h-11 rounded-lg bg-tinta px-5 text-sm font-medium text-white transition hover:bg-tinta-suave disabled:opacity-40"
            >
              {cargando ? "Consultando…" : "Validar"}
            </button>
          </div>
        </form>
        </details>
        {error ? <p className="mt-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
      </section>

      <section aria-live="polite">
        {resultado?.registrado ? (
          <article className="relative overflow-hidden rounded-2xl border border-verificado/30 bg-white p-6 shadow-xl shadow-verificado/10">
            <div className="absolute inset-x-0 top-0 h-1.5 bg-verificado" />
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-verificado">Título auténtico</p>
                <h2 className="mt-2 font-display text-3xl leading-tight text-tinta">{resultado.tituloOtorgado}</h2>
              </div>
              <Sello texto="REGISTRADO · SNIESE · AUTÉNTICO · " className="size-20 shrink-0" />
            </div>
            <dl className="mt-6 space-y-3 text-sm">
              {[
                ["Titular", resultado.titular],
                ["Carrera", resultado.carrera],
                ["Institución", resultado.institucion],
                ["Fecha de grado", fechaLarga(resultado.fechaGrado)],
                ["Número de título", resultado.numeroTitulo],
                ["Registro SNIESE", resultado.numeroRegistro],
                ["Fecha de registro", fechaLarga(resultado.fechaRegistro)],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-dashed pb-2.5">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="text-right font-medium text-tinta">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 text-xs text-muted-foreground">
              Datos tomados del registro oficial del SNIESE.
            </p>
          </article>
        ) : resultado ? (
          <article className="relative overflow-hidden rounded-2xl border border-destructive/30 bg-white p-6 shadow-xl">
            <div className="absolute inset-x-0 top-0 h-1.5 bg-destructive" />
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-destructive">Sin coincidencias</p>
            <h2 className="mt-2 font-display text-3xl leading-tight text-tinta">Este documento no figura en el registro.</h2>
            <p className="mt-3 text-sm text-muted-foreground">
              Puede ser un archivo modificado, un documento escaneado o reimpreso, o un título que aún no ha sido registrado.
              Pide al graduado el PDF original que descargó del portal.
            </p>
          </article>
        ) : (
          <aside className="rounded-2xl border bg-white p-6 shadow-xl shadow-tinta/5">
            <h2 className="font-semibold text-tinta">Así de fácil</h2>
            <ol className="mt-4 space-y-4 text-sm text-muted-foreground">
              {[
                ["Sube el PDF", "Usa el archivo original que el graduado descargó del portal."],
                ["Lo revisamos", "Comparamos el documento con el registro oficial, sin guardar el archivo."],
                ["Ves el resultado", "Si es auténtico, verás el título, la carrera y el número de registro."],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-tinta font-mono text-[11px] text-laton">{i + 1}</span>
                  <span><strong className="block text-tinta">{t}</strong>{d}</span>
                </li>
              ))}
            </ol>
          </aside>
        )}
      </section>
    </div>
  );
}
