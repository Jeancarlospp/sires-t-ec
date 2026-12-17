"use client";

// Panel de registro en el SNIESE (RF-16 a RF-19, RF-37): remitir, reintentar la cola y seguir
// la respuesta. El selector de comportamiento del entorno de integración solo existe con
// DEMO_MODE (CTL-18): si el servidor responde 404, el selector se oculta.
import Link from "next/link";
import { useState } from "react";
import { TituloPagina } from "@/components/marca/titulo-pagina";
import { useCarga } from "@/components/use-carga";
import { Button } from "@/components/ui/button";
import { codigoDe, mensajeDe, type ModoSimulador, type PanelSniese as Datos, snieseApi } from "@/lib/api";
import { cn } from "@/lib/utils";

const ESTADO: Record<string, { etiqueta: string; tono: string }> = {
  TITULO_EMITIDO: { etiqueta: "Listo para enviar", tono: "bg-laton-suave text-[oklch(0.45_0.09_70)]" },
  REMITIDA_SNIESE: { etiqueta: "Pendiente", tono: "bg-sky-50 text-sky-800" },
  OBSERVADA_SNIESE: { etiqueta: "Con observaciones", tono: "bg-red-50 text-red-800" },
  REGISTRADA: { etiqueta: "Registrado", tono: "bg-verificado-suave text-verificado" },
  LISTA_PARA_ENTREGA: { etiqueta: "Registrado · entrega habilitada", tono: "bg-verificado-suave text-verificado" },
};

const MODOS: { modo: ModoSimulador; titulo: string; texto: string }[] = [
  { modo: "registrar", titulo: "Disponible", texto: "Responde con número de registro." },
  { modo: "observar", titulo: "Con observaciones", texto: "Devuelve el título para corrección." },
  { modo: "caido", titulo: "Sin servicio", texto: "No responde; los envíos quedan pendientes." },
];

function fechaHora(iso: string) {
  return new Date(iso).toLocaleString("es-EC", { dateStyle: "medium", timeStyle: "short" });
}

export function PanelSniese() {
  const { datos, error, cargando, recargar } = useCarga<Datos>(snieseApi.panel);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [sinSelector, setSinSelector] = useState(false);

  async function accion(clave: string, fn: () => Promise<string>) {
    setOcupado(clave);
    setAviso(null);
    try {
      setAviso({ tipo: "ok", texto: await fn() });
    } catch (e) {
      if (clave.startsWith("modo") && codigoDe(e) === "RECURSO_NO_ENCONTRADO") setSinSelector(true);
      setAviso({ tipo: "error", texto: mensajeDe(e) });
    } finally {
      setOcupado(null);
      void recargar();
    }
  }

  const remitir = (tramiteId: string, codigo: string) =>
    accion(`remitir-${tramiteId}`, async () => {
      const r = await snieseApi.remitir(tramiteId);
      if (r.estado === "REGISTRADO") return `${codigo} quedó registrado con el número ${r.numeroRegistro}.`;
      if (r.estado === "OBSERVADO") return `El SNIESE devolvió ${codigo} con observaciones.`;
      return `El SNIESE no respondió. ${codigo} quedó pendiente y se reintentará sin duplicar el registro.`;
    });

  const procesar = () =>
    accion("procesar", async () => {
      const r = await snieseApi.procesar();
      if (r.procesados === 0) return "No hay envíos pendientes.";
      return `Reintentos: ${r.procesados}. Registrados: ${r.registrados}. Con observaciones: ${r.observados}. Siguen pendientes: ${r.pendientes}.`;
    });

  const cambiarModo = (modo: ModoSimulador) =>
    accion(`modo-${modo}`, async () => {
      await snieseApi.modo(modo);
      return `Servicio SNIESE: ${MODOS.find((m) => m.modo === modo)?.titulo.toLowerCase()}.`;
    });

  const expedientes = datos?.expedientes ?? [];
  const registrados = expedientes.filter((e) => e.registro).length;

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-6 py-10 lg:px-10">
      <TituloPagina
        etiqueta="Registro oficial"
        titulo="Registro en el SNIESE"
        texto="Envía los títulos firmados al SNIESE y sigue su registro. Si el servicio no responde, el envío queda pendiente y se reintenta sin duplicar el registro."
        acciones={
          <Button onClick={procesar} disabled={ocupado !== null} variant="outline">
            {ocupado === "procesar" ? "Reintentando…" : "Reintentar pendientes"}
          </Button>
        }
      />

      {aviso ? (
        <p role={aviso.tipo === "error" ? "alert" : "status"} className={cn(
          "rounded-xl border px-4 py-3 text-sm",
          aviso.tipo === "ok" ? "border-verificado/30 bg-verificado-suave text-verificado" : "border-destructive/30 bg-destructive/10 text-destructive",
        )}>{aviso.texto}</p>
      ) : null}
      {error ? <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{mensajeDe(error)}</p> : null}

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["Expedientes", expedientes.length],
          ["Registrados", registrados],
          ["Pendientes", datos?.enCola ?? 0],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl border bg-white p-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">{k}</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums text-tinta">{datos ? v : "—"}</p>
          </div>
        ))}
      </section>

      {!sinSelector ? (
        <section className="rounded-2xl border bg-white p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-semibold text-tinta">Estado del servicio SNIESE</h2>
            <p className="text-xs text-muted-foreground">Ambiente de pruebas de aceptación: permite ensayar cada respuesta del servicio</p>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {MODOS.map((m) => {
              const activo = datos?.modo === m.modo;
              return (
                <button
                  key={m.modo}
                  type="button"
                  disabled={ocupado !== null || activo}
                  onClick={() => void cambiarModo(m.modo)}
                  className={cn(
                    "rounded-xl border p-4 text-left transition",
                    activo ? "border-tinta bg-tinta text-white" : "hover:border-tinta/30",
                  )}
                >
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <span className={cn("size-2 rounded-full", m.modo === "registrar" ? "bg-verificado" : m.modo === "observar" ? "bg-laton" : "bg-destructive")} />
                    {m.titulo}
                  </span>
                  <span className={cn("mt-1 block text-xs", activo ? "text-white/60" : "text-muted-foreground")}>{m.texto}</span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="overflow-hidden rounded-2xl border bg-white">
        <div className="border-b px-5 py-4">
          <h2 className="font-semibold text-tinta">Expedientes</h2>
        </div>
        {cargando && !datos ? (
          <p className="p-5 text-sm text-muted-foreground">Cargando…</p>
        ) : expedientes.length === 0 ? (
          <p className="p-5 text-sm text-muted-foreground">No hay títulos emitidos pendientes de registro.</p>
        ) : (
          <ul className="divide-y">
            {expedientes.map((e) => {
              const estado = ESTADO[e.estado] ?? { etiqueta: e.estado, tono: "bg-muted" };
              const puedeRemitir = e.estado === "TITULO_EMITIDO" || e.estado === "OBSERVADA_SNIESE";
              const motivo = e.ultimoEnvio?.estado === "OBSERVADO" ? e.ultimoEnvio.respuesta?.motivo : null;
              return (
                <li key={e.tramiteId} className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <div className="min-w-52 flex-1">
                    <p className="font-mono text-sm font-medium text-tinta">{e.codigo}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {e.registro
                        ? `${e.registro.numeroRegistro} · ${e.registro.fechaRegistro}`
                        : e.ultimoEnvio
                          ? `Último intento ${fechaHora(e.ultimoEnvio.actualizadoEn)} · ${e.ultimoEnvio.intentos} ${e.ultimoEnvio.intentos === 1 ? "intento" : "intentos"}`
                          : "Aún no enviado"}
                    </p>
                    {motivo ? <p className="mt-1 text-xs text-red-700">{motivo.replace(/^SIMULADO:\s*/, "")}</p> : null}
                  </div>
                  <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", estado.tono)}>{estado.etiqueta}</span>
                  <div className="flex gap-2">
                    {puedeRemitir ? (
                      <Button size="sm" disabled={ocupado !== null} onClick={() => void remitir(e.tramiteId, e.codigo)}>
                        {ocupado === `remitir-${e.tramiteId}` ? "Enviando…" : e.estado === "OBSERVADA_SNIESE" ? "Reenviar" : "Enviar al SNIESE"}
                      </Button>
                    ) : null}
                    <Link href={`/ente/emision?tramiteId=${e.tramiteId}`} className="rounded-md border px-2.5 py-1 text-xs leading-6 hover:bg-muted">
                      Expediente
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
