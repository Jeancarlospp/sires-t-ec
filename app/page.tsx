import Link from "next/link";
import { BandaGuilloche, Guilloche } from "@/components/marca/guilloche";
import { Logo } from "@/components/marca/logo";
import { Sello } from "@/components/marca/sello";

const PASOS = [
  { n: "01", titulo: "Solicitud", rol: "Graduado", texto: "Datos académicos precargados del sistema oficial. El graduado solo adjunta sus documentos.", control: "Validación en servidor · archivos cifrados" },
  { n: "02", titulo: "Verificación", rol: "Secretaría", texto: "Lista de control, observaciones por documento y subsanación con intentos limitados.", control: "Máquina de estados · rastro por consulta" },
  { n: "03", titulo: "Emisión y firma", rol: "Autoridad firmante", texto: "Acta y título generados desde datos verificados. Firma tras confirmar un código de un solo uso.", control: "SHA-256 + JWS · separación de funciones" },
  { n: "04", titulo: "Registro SNIESE", rol: "Registro", texto: "Remisión con clave de idempotencia y cola de reintentos. Un solo registro por título.", control: "Huella de la bitácora anclada" },
  { n: "05", titulo: "Entrega", rol: "Graduado", texto: "Descarga solo con registro oficial confirmado. El graduado confirma la recepción.", control: "Integridad comprobada al entregar" },
];

const CONTROLES = [
  { titulo: "Identidad robusta", texto: "Contraseñas con Argon2id, bloqueo temporal tras cinco intentos y segundo factor obligatorio para el personal.", amenaza: "Adivinación y robo de credenciales" },
  { titulo: "Autorización por trámite", texto: "Cada solicitud se autoriza en el servidor por rol, permiso y titularidad. Ocultar un botón nunca es la defensa.", amenaza: "Acceso a expedientes ajenos" },
  { titulo: "Documentos íntegros", texto: "Cada documento emitido lleva su huella SHA-256 y firma JWS. Un solo byte cambiado se detecta al comprobar.", amenaza: "Alteración de títulos" },
  { titulo: "Firma con reautenticación", texto: "Firmar exige un código nuevo vigente cinco minutos. Quien aprueba un trámite no puede firmarlo.", amenaza: "Sesiones robadas y fraude interno" },
  { titulo: "Bitácora encadenada", texto: "Cada evento sella al anterior y su huella se entrega a terceros: al SNIESE en cada remisión y a la Contraloría al cierre del día.", amenaza: "Borrado de rastros" },
  { titulo: "Archivos analizados", texto: "Se revisa el contenido real de cada archivo: PDF con código, tipos falsos y malware conocido se rechazan antes de guardarse cifrados.", amenaza: "Archivos maliciosos" },
];

const NORMAS = [
  "Ley Orgánica de Protección de Datos Personales",
  "Ley de Comercio Electrónico, Firmas y Mensajes de Datos",
  "Reglamento de Régimen Académico · registro en 45 días",
  "Esquema Gubernamental de Seguridad de la Información",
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
            <a href="#proceso" className="hover:text-white">Proceso</a>
            <a href="#seguridad" className="hover:text-white">Seguridad</a>
            <Link href="/verificar" className="hover:text-white">Verificar un título</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/ente/ingresar" className="hidden rounded-full px-4 py-2 text-sm text-white/80 hover:text-white sm:inline-flex">
              Acceso institucional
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
            <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs uppercase tracking-[0.2em] text-laton">
              <span className="size-1.5 rounded-full bg-verificado" /> Integridad de extremo a extremo
            </p>
            <h1 className="font-display text-5xl leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
              Títulos universitarios que se <em className="text-laton">verifican</em>, no que se creen.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/70">
              SIRES-T EC emite, firma, registra en el SNIESE y entrega títulos electrónicos con una cadena de custodia
              que cualquier empleador, universidad o autoridad puede comprobar en segundos.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/verificar" className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-tinta transition hover:bg-laton">
                Verificar un título
              </Link>
              <a href="#proceso" className="rounded-full border border-white/25 px-6 py-3 text-sm font-medium text-white transition hover:border-white/60">
                Ver cómo funciona
              </a>
            </div>
            <dl className="mt-14 grid max-w-xl grid-cols-3 gap-6 border-t border-white/10 pt-8">
              {[["SHA-256", "huella por documento"], ["2 testigos", "anclan la bitácora"], ["0 datos", "salen al verificar"]].map(([a, b]) => (
                <div key={a}>
                  <dt className="font-display text-3xl text-white">{a}</dt>
                  <dd className="mt-1 text-xs uppercase tracking-wider text-white/50">{b}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Certificado */}
          <div className="relative mx-auto w-full max-w-md">
            <div className="absolute -inset-6 rounded-[2rem] bg-laton/10 blur-2xl" />
            <div className="relative overflow-hidden rounded-2xl bg-[oklch(0.985_0.008_85)] p-7 text-tinta shadow-2xl ring-1 ring-black/5">
              <Guilloche className="pointer-events-none absolute -right-24 -top-24 size-80 text-tinta/[0.07]" />
              <BandaGuilloche className="absolute inset-x-0 top-0 h-8 text-laton/50" />
              <div className="relative mt-4 flex items-start justify-between">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">Título electrónico</p>
                  <p className="mt-1 font-mono text-sm">TIT-2026-000147</p>
                </div>
                <Sello texto="SIRES-T EC · FIRMADO · REGISTRADO · " className="size-20" />
              </div>
              <p className="relative mt-6 font-display text-3xl leading-tight">Ingeniero en Sistemas</p>
              <p className="relative mt-1 text-sm text-muted-foreground">Facultad de Ingeniería · Promoción 2026</p>
              <div className="relative mt-6 space-y-2.5 text-xs">
                {[["Firma", "JWS · certificado vigente"], ["Registro SNIESE", "SNIESE-2026-000147"], ["Bitácora", "evento 1 284 · anclado"]].map(([k, v]) => (
                  <div key={k} className="flex justify-between border-b border-dashed border-tinta/15 pb-2">
                    <span className="text-muted-foreground">{k}</span>
                    <span className="font-medium">{v}</span>
                  </div>
                ))}
              </div>
              <div className="relative mt-5 rounded-lg bg-tinta px-3 py-2.5 font-mono text-[10.5px] leading-relaxed text-laton">
                sha256 · 9f2c4e81b7a3d05e6c1f8a92 47b0d3e5c8a1f6029d4b7e3a1c5f8e20b6d9
              </div>
            </div>
          </div>
        </div>
        <BandaGuilloche className="relative h-10 w-full text-laton/25" />
      </section>

      {/* ---------- Garantías ---------- */}
      <section className="border-b bg-white">
        <div className="mx-auto grid max-w-7xl gap-px overflow-hidden px-6 py-10 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Datos desde la fuente", "Nombre, carrera y notas vienen del sistema académico, nunca del formulario."],
            ["Un registro por título", "Reintentos sin duplicados aunque el SNIESE no responda."],
            ["Fraude interno visible", "La conciliación cruza trámites, títulos, registros y bitácora."],
            ["Privacidad por defecto", "Solo identificadores en la bitácora; documentos cifrados con AES-256-GCM."],
          ].map(([t, d]) => (
            <div key={t} className="px-4 py-3">
              <p className="text-sm font-semibold text-tinta">{t}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Proceso ---------- */}
      <section id="proceso" className="trama-seguridad scroll-mt-10">
        <div className="mx-auto max-w-7xl px-6 py-24">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-laton">El proceso</p>
            <h2 className="mt-3 font-display text-4xl leading-tight text-tinta sm:text-5xl">Cinco etapas. Un control en cada una.</h2>
            <p className="mt-4 text-muted-foreground">
              Cada cambio de estado pasa por una sola puerta, queda firmado en la bitácora y solo avanza por las transiciones permitidas.
            </p>
          </div>
          <ol className="mt-14 grid gap-4 md:grid-cols-5">
            {PASOS.map((p, i) => (
              <li key={p.n} className="group relative rounded-2xl border bg-white p-5 shadow-[0_1px_0_oklch(0.9_0.01_85)] transition hover:-translate-y-0.5 hover:shadow-lg">
                {i < PASOS.length - 1 ? <span className="absolute -right-3 top-9 hidden h-px w-6 bg-laton/60 md:block" aria-hidden /> : null}
                <span className="font-display text-4xl text-laton">{p.n}</span>
                <p className="mt-3 text-[11px] uppercase tracking-wider text-muted-foreground">{p.rol}</p>
                <h3 className="mt-1 text-lg font-semibold text-tinta">{p.titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.texto}</p>
                <p className="mt-4 inline-flex rounded-full bg-verificado-suave px-2.5 py-1 text-[11px] font-medium text-verificado">{p.control}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- Seguridad ---------- */}
      <section id="seguridad" className="scroll-mt-10 bg-tinta text-white">
        <div className="mx-auto max-w-7xl px-6 py-24">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-laton">Seguridad por diseño</p>
              <h2 className="mt-3 font-display text-4xl leading-tight sm:text-5xl">No toda seguridad es buena. Esta está justificada.</h2>
              <p className="mt-5 text-white/65">
                Cada control responde a una amenaza concreta del modelo de amenazas, trazada a MITRE ATT&CK. Lo que no
                reduce un riesgo real no se implementa: se documenta como riesgo aceptado.
              </p>
              <div className="mt-8 flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-5">
                <Guilloche className="size-16 shrink-0 text-laton" grosor={0.5} />
                <p className="text-sm text-white/75">
                  La huella de la bitácora queda en manos de dos testigos externos. Alterar un evento, incluso recalculando
                  toda la cadena, deja de coincidir con lo que ellos guardan.
                </p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {CONTROLES.map((c) => (
                <article key={c.titulo} className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 transition hover:border-laton/40 hover:bg-white/[0.07]">
                  <h3 className="font-semibold">{c.titulo}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/65">{c.texto}</p>
                  <p className="mt-4 text-[11px] uppercase tracking-wider text-laton/90">Frente a: {c.amenaza}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Verificación ---------- */}
      <section className="relative overflow-hidden bg-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-6 py-20 lg:grid-cols-[1fr_auto]">
          <div>
            <h2 className="font-display text-4xl leading-tight text-tinta">¿Recibiste un título? Compruébalo sin pedir permiso a nadie.</h2>
            <p className="mt-3 max-w-2xl text-muted-foreground">
              Arrastra el PDF: su huella se calcula en tu navegador, el archivo nunca sale de tu equipo, y se contrasta con el registro del SNIESE.
            </p>
          </div>
          <Link href="/verificar" className="inline-flex items-center justify-center rounded-full bg-tinta px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-tinta-suave">
            Abrir el verificador
          </Link>
        </div>
      </section>

      {/* ---------- Pie ---------- */}
      <footer className="border-t bg-papel">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-[1fr_1.4fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-sm text-sm text-muted-foreground">
              Sistema de emisión y seguimiento de títulos universitarios con integridad verificable.
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Marco normativo</p>
            <ul className="mt-4 grid gap-2 text-sm text-tinta sm:grid-cols-2">
              {NORMAS.map((n) => (
                <li key={n} className="flex gap-2"><span className="mt-2 size-1 shrink-0 rounded-full bg-laton" />{n}</li>
              ))}
            </ul>
          </div>
        </div>
        <div className="border-t">
          <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-2 px-6 py-5 text-xs text-muted-foreground">
            <span>© 2026 SIRES-T EC</span>
            <span>Ingeniería de la Seguridad de Software</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
