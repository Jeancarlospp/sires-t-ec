import Link from "next/link";
import { BandaGuilloche, Guilloche } from "@/components/marca/guilloche";
import { Logo } from "@/components/marca/logo";
import { Sello } from "@/components/marca/sello";

const PASOS = [
  { n: "01", titulo: "Solicitas", quien: "Graduado", texto: "Tus datos académicos ya están cargados. Solo revisas, adjuntas tu cédula y tu foto, y envías.", recibes: "Comprobante con número de trámite" },
  { n: "02", titulo: "Secretaría revisa", quien: "Secretaría General", texto: "Si algo falta, te lo indican documento por documento y lo corriges desde tu cuenta.", recibes: "Observaciones claras, sin ir a ventanilla" },
  { n: "03", titulo: "Se firma", quien: "Autoridades", texto: "El acta y el título se generan automáticamente y las autoridades los firman electrónicamente.", recibes: "Título con firma electrónica" },
  { n: "04", titulo: "Se registra", quien: "SNIESE", texto: "La universidad remite tu título al SNIESE y el sistema hace el seguimiento hasta obtener el registro.", recibes: "Número de registro oficial" },
  { n: "05", titulo: "Lo recibes", quien: "Graduado", texto: "Descargas tu título desde el portal y confirmas la recepción. Listo para presentarlo donde lo necesites.", recibes: "Título digital para compartir" },
];

const PUBLICOS = [
  {
    titulo: "Graduados",
    texto: "Solicita tu título sin filas, sabe en qué etapa está en todo momento y descárgalo cuando esté listo.",
    puntos: ["Datos académicos precargados", "Avisos en cada cambio", "Descarga desde cualquier lugar"],
  },
  {
    titulo: "Secretaría General",
    texto: "Una bandeja ordenada por antigüedad, lista de revisión por solicitud y observaciones que el graduado atiende en línea.",
    puntos: ["Bandeja priorizada", "Revisión guiada", "Historial completo de cada trámite"],
  },
  {
    titulo: "Autoridades",
    texto: "Firma de actas y títulos desde el navegador, con documentos generados a partir de datos ya revisados.",
    puntos: ["Documentos listos para firmar", "Firma electrónica", "Sin imprimir ni trasladar papeles"],
  },
  {
    titulo: "Empleadores y universidades",
    texto: "Validan un título en segundos subiendo el PDF que les entregó el graduado. Sin llamadas, sin oficios, sin esperas.",
    puntos: ["Validación inmediata", "Datos del registro oficial", "Sin crear una cuenta"],
  },
];

export default function Portada() {
  return (
    <div className="bg-papel text-foreground">
      {/* ---------- Cabecera ---------- */}
      <header className="absolute inset-x-0 top-0 z-20">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-6 py-5">
          <Link href="/" aria-label="SIRES-T EC, inicio">
            <Logo claro />
          </Link>
          <nav className="hidden items-center gap-7 text-sm text-white/70 md:flex">
            <a href="#como-funciona" className="hover:text-white">Cómo funciona</a>
            <a href="#para-quien" className="hover:text-white">Para quién</a>
            <Link href="/verificar" className="hover:text-white">Validar un título</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/ente/ingresar" className="hidden rounded-full px-4 py-2 text-sm text-white/80 hover:text-white sm:inline-flex">
              Personal universitario
            </Link>
            <Link href="/ingresar" className="rounded-full bg-laton px-4 py-2 text-sm font-medium text-tinta shadow-sm transition hover:brightness-105">
              Portal del graduado
            </Link>
          </div>
        </div>
      </header>

      {/* ---------- Hero ---------- */}
      <section className="relative overflow-hidden bg-tinta text-white">
        <Guilloche className="pointer-events-none absolute -right-40 -top-24 size-[760px] opacity-[0.16]" colores={["var(--laton)", "oklch(0.8 0.08 200)", "var(--laton)"]} animado />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_20%_10%,oklch(0.36_0.08_258/.9),transparent_60%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-6 pb-24 pt-36 lg:grid-cols-[1.1fr_0.9fr] lg:pb-32 lg:pt-44">
          <div>
            <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm text-white/80">
              <span className="size-1.5 rounded-full bg-verificado" /> Títulos universitarios en línea
            </p>
            <h1 className="font-display text-5xl leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
              Tu título universitario, <em className="text-laton">sin filas ni papeles</em>.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/70">
              Solicítalo desde casa, sigue cada etapa en tiempo real y recíbelo con firma electrónica y registro en el
              SNIESE, listo para presentarlo donde lo necesites.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/ingresar" className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-tinta transition hover:bg-laton">
                Solicitar mi título
              </Link>
              <Link href="/verificar" className="rounded-full border border-white/25 px-6 py-3 text-sm font-medium text-white transition hover:border-white/60">
                Validar un título
              </Link>
            </div>
            <dl className="mt-14 grid max-w-xl grid-cols-3 gap-6 border-t border-white/10 pt-8">
              {[["5 etapas", "visibles de principio a fin"], ["En línea", "de la solicitud a la entrega"], ["Segundos", "para validar un título"]].map(([a, b]) => (
                <div key={a}>
                  <dt className="font-display text-3xl text-white">{a}</dt>
                  <dd className="mt-1 text-sm text-white/55">{b}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Título de ejemplo */}
          <div className="relative mx-auto w-full max-w-md">
            <div className="absolute -inset-6 rounded-[2rem] bg-laton/10 blur-2xl" />
            <div className="relative overflow-hidden rounded-2xl bg-[oklch(0.985_0.008_85)] p-7 text-tinta shadow-2xl ring-1 ring-black/5">
              <Guilloche className="pointer-events-none absolute -right-24 -top-24 size-80 text-tinta/[0.07]" />
              <BandaGuilloche className="absolute inset-x-0 top-0 h-8 text-laton/50" />
              <div className="relative mt-4 flex items-start justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Título electrónico</p>
                  <p className="mt-1 font-mono text-sm">TIT-2026-000147</p>
                </div>
                <Sello texto="SIRES-T EC · FIRMADO · REGISTRADO · " className="size-20" />
              </div>
              <p className="relative mt-6 font-display text-3xl leading-tight">Ingeniera en Sistemas</p>
              <p className="relative mt-1 text-sm text-muted-foreground">Facultad de Ingeniería · Promoción 2026</p>
              <div className="relative mt-6 space-y-2.5 text-sm">
                {[["Firma electrónica", "Autoridad académica"], ["Registro SNIESE", "SNIESE-2026-000147"], ["Estado", "Listo para descargar"]].map(([k, v]) => (
                  <div key={k} className="flex justify-between border-b border-dashed border-tinta/15 pb-2">
                    <span className="text-muted-foreground">{k}</span>
                    <span className="font-medium">{v}</span>
                  </div>
                ))}
              </div>
              <div className="relative mt-5 flex items-center gap-2 rounded-lg bg-verificado-suave px-3 py-2.5 text-sm text-verificado">
                <svg viewBox="0 0 16 16" className="size-4 shrink-0" aria-hidden fill="none"><path d="M3.5 8.3l2.8 2.8 6.2-6.4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                Cualquier empleador puede validarlo en línea
              </div>
            </div>
          </div>
        </div>
        <BandaGuilloche className="relative h-10 w-full text-laton/25" />
      </section>

      {/* ---------- Beneficios ---------- */}
      <section className="border-b bg-white">
        <div className="mx-auto grid max-w-7xl gap-px px-6 py-10 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Sin volver a escribir tus datos", "Nombre, carrera y fecha de grado vienen del registro académico."],
            ["Sabes siempre dónde está", "Cada etapa muestra su fecha y el siguiente paso."],
            ["Correcciones en línea", "Si falta algo, lo subsanas desde tu cuenta, sin ir a ventanilla."],
            ["Avisos oportunos", "Te avisamos cuando tu trámite avanza o necesita tu atención."],
          ].map(([t, d]) => (
            <div key={t} className="px-4 py-3">
              <p className="text-sm font-semibold text-tinta">{t}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Cómo funciona ---------- */}
      <section id="como-funciona" className="trama-seguridad scroll-mt-10">
        <div className="mx-auto max-w-7xl px-6 py-24">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-laton">Cómo funciona</p>
            <h2 className="mt-3 font-display text-4xl leading-tight text-tinta sm:text-5xl">De la solicitud a tu título, en cinco pasos.</h2>
            <p className="mt-4 text-muted-foreground">
              Todo el proceso ocurre en un solo lugar. Tú y la universidad ven el mismo avance, con fechas y responsables.
            </p>
          </div>
          <ol className="mt-14 grid gap-4 md:grid-cols-5">
            {PASOS.map((p, i) => (
              <li key={p.n} className="relative flex flex-col rounded-2xl border bg-white p-5 shadow-[0_1px_0_oklch(0.9_0.01_85)] transition hover:-translate-y-0.5 hover:shadow-lg">
                {i < PASOS.length - 1 ? <span className="absolute -right-3 top-9 hidden h-px w-6 bg-laton/60 md:block" aria-hidden /> : null}
                <span className="font-display text-4xl text-laton">{p.n}</span>
                <p className="mt-3 text-xs text-muted-foreground">{p.quien}</p>
                <h3 className="mt-0.5 text-lg font-semibold text-tinta">{p.titulo}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{p.texto}</p>
                <p className="mt-4 rounded-lg bg-verificado-suave px-2.5 py-1.5 text-xs font-medium text-verificado">{p.recibes}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- Para quién ---------- */}
      <section id="para-quien" className="scroll-mt-10 bg-tinta text-white">
        <div className="mx-auto max-w-7xl px-6 py-24">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-laton">Para quién</p>
            <h2 className="mt-3 font-display text-4xl leading-tight sm:text-5xl">Un mismo sistema para todos los que intervienen.</h2>
            <p className="mt-4 text-white/65">
              Cada persona entra a su propio espacio y ve solo lo que necesita para hacer su parte.
            </p>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {PUBLICOS.map((p) => (
              <article key={p.titulo} className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-6 transition hover:border-laton/40 hover:bg-white/[0.07]">
                <h3 className="text-lg font-semibold">{p.titulo}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-white/65">{p.texto}</p>
                <ul className="mt-5 space-y-2 text-sm text-white/85">
                  {p.puntos.map((x) => (
                    <li key={x} className="flex items-center gap-2">
                      <span className="size-1.5 shrink-0 rounded-full bg-laton" />
                      {x}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Validación ---------- */}
      <section className="relative overflow-hidden bg-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-6 py-20 lg:grid-cols-[1fr_auto]">
          <div>
            <h2 className="font-display text-4xl leading-tight text-tinta">¿Te presentaron un título? Valídalo en segundos.</h2>
            <p className="mt-3 max-w-2xl text-muted-foreground">
              Sube el PDF que te entregó el graduado y comprueba al instante si es auténtico y está registrado en el SNIESE.
              No necesitas crear una cuenta.
            </p>
          </div>
          <Link href="/verificar" className="inline-flex items-center justify-center rounded-full bg-tinta px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-tinta-suave">
            Validar un título
          </Link>
        </div>
      </section>

      {/* ---------- Pie ---------- */}
      <footer className="border-t bg-papel">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-[1.2fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-sm text-sm text-muted-foreground">
              Solicitud, emisión, registro y entrega de títulos universitarios en línea.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-tinta">Accesos</p>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li><Link href="/ingresar" className="hover:text-tinta">Portal del graduado</Link></li>
              <li><Link href="/ente/ingresar" className="hover:text-tinta">Personal universitario</Link></li>
              <li><Link href="/verificar" className="hover:text-tinta">Validar un título</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-tinta">Atención</p>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li>Secretaría General</li>
              <li>Lunes a viernes, de 08:00 a 17:00</li>
              <li>Tus datos se tratan conforme a la Ley Orgánica de Protección de Datos Personales.</li>
            </ul>
          </div>
        </div>
        <div className="border-t">
          <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-2 px-6 py-5 text-xs text-muted-foreground">
            <span>© 2026 SIRES-T EC</span>
            <span>Títulos universitarios verificables</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
