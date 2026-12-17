"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Permiso } from "@/lib/contracts/permisos";
import type { DocumentoEmitido } from "@/lib/contracts/puertos";
import type { EstadoTramite } from "@/lib/contracts/tramite";

interface Resumen {
  tramiteId: string;
  codigo: string;
  estado: EstadoTramite;
}

interface Expediente extends Resumen {
  permisos: Permiso[];
  documentos: DocumentoEmitido[];
}

const estados: Partial<Record<EstadoTramite, string>> = {
  APROBADA: "Aprobada",
  TITULO_EMITIDO: "Título emitido",
  REMITIDA_SNIESE: "Remitida al SNIESE",
  OBSERVADA_SNIESE: "Observada por el SNIESE",
  REGISTRADA: "Registrada en SNIESE",
  LISTA_PARA_ENTREGA: "Lista para entrega",
  ENTREGADA: "Entregada",
  FINALIZADA: "Finalizada",
};

function mostrarEstado(estado: EstadoTramite) {
  return estados[estado] ?? estado.toLowerCase().replaceAll("_", " ");
}

async function consultar<T>(ruta: string, opciones?: RequestInit): Promise<T> {
  const respuesta = await fetch(ruta, { cache: "no-store", ...opciones });
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok || datos === null) {
    throw new Error(datos?.error?.mensaje ?? "No se pudo completar la operación.");
  }
  return datos;
}

export function PanelEmision({ tramiteInicial }: { tramiteInicial: string }) {
  const [bandeja, setBandeja] = useState<Resumen[]>([]);
  const [busqueda, setBusqueda] = useState(tramiteInicial);
  const [expediente, setExpediente] = useState<Expediente | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [otp, setOtp] = useState("");

  useEffect(() => {
    const control = new AbortController();
    const opciones = { signal: control.signal };
    void consultar<{ expedientes: Resumen[] }>("/api/emision", opciones)
      .then(({ expedientes }) => setBandeja(expedientes))
      .catch((e: Error) => { if (!control.signal.aborted) setError(e.message); });
    if (tramiteInicial) {
      void consultar<Expediente>("/api/emision/" + encodeURIComponent(tramiteInicial), opciones)
        .then(setExpediente)
        .catch((e: Error) => { if (!control.signal.aborted) setError(e.message); });
    }
    return () => control.abort();
  }, [tramiteInicial]);

  async function cargar(tramiteId: string) {
    const actual = await consultar<Expediente>("/api/emision/" + encodeURIComponent(tramiteId));
    setExpediente(actual);
    setBusqueda(actual.tramiteId);
    setBandeja((lista) => lista.map((r) => r.tramiteId === actual.tramiteId
      ? { ...r, estado: actual.estado } : r));
  }

  async function procesar(accion: () => Promise<void>) {
    setOcupado(true);
    setError("");
    setMensaje("");
    try {
      await accion();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo completar la operación.");
    } finally {
      setOcupado(false);
    }
  }

  async function mutar(ruta: string, tramiteId: string, texto: string) {
    await consultar(ruta, { method: "POST" });
    await cargar(tramiteId);
    setMensaje(texto);
  }

  function buscar(e: FormEvent) {
    e.preventDefault();
    void procesar(async () => {
      setExpediente(null);
      await cargar(busqueda.trim());
    });
  }

  const emitir = expediente?.permisos.includes("emitir");
  const registrar = expediente?.permisos.includes("registrar");
  const requiereFirma = expediente?.estado === "APROBADA" && expediente.documentos.some((d) => !d.firmado);
  const actaFirmada = expediente?.documentos.some((d) => d.tipo === "ACTA" && d.firmado);

  return (
    <div className="space-y-6">
      <form className="flex flex-wrap items-end gap-3 rounded-lg border p-4" onSubmit={buscar}>
        <div className="min-w-56 flex-1 space-y-1.5">
          <Label htmlFor="busqueda-tramite">Expediente</Label>
          <Input id="busqueda-tramite" value={busqueda} onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Identificador del expediente (o elíjalo de la lista)" required />
        </div>
        <Button disabled={ocupado} type="submit">Abrir expediente</Button>
      </form>

      {error && <p role="alert" className="rounded-md border border-red-300 bg-red-50 p-3 text-red-900">{error}</p>}
      {mensaje && <p role="status" className="rounded-md border border-green-300 bg-green-50 p-3 text-green-900">{mensaje}</p>}

      {bandeja.length > 0 && (
        <section className="space-y-3 rounded-lg border p-4" aria-labelledby="bandeja-emision">
          <h2 id="bandeja-emision" className="text-lg font-semibold">Expedientes por emitir o entregar</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {bandeja.map((r) => (
              <li key={r.tramiteId}>
                <button type="button" disabled={ocupado}
                  className="flex w-full items-center justify-between gap-2 rounded-md border p-3 text-left text-sm hover:bg-muted focus-visible:outline-2"
                  onClick={() => void procesar(() => cargar(r.tramiteId))}>
                  <span className="font-medium">{r.codigo}</span>
                  <Badge variant="secondary">{mostrarEstado(r.estado)}</Badge>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {expediente && (
        <section className="space-y-5 rounded-lg border p-4 sm:p-6" aria-labelledby="expediente-emision">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="expediente-emision" className="text-xl font-semibold">{expediente.codigo}</h2>
            <Badge>{mostrarEstado(expediente.estado)}</Badge>
          </div>
          {emitir && expediente.estado === "APROBADA" && expediente.documentos.length === 0 && (
            <Button disabled={ocupado} onClick={() => void procesar(() =>
              mutar("/api/emision/" + expediente.tramiteId, expediente.tramiteId, "Acta y título generados."))}>
              Generar acta y título
            </Button>
          )}

          {emitir && requiereFirma && (
            <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => {
              e.preventDefault();
              void procesar(async () => {
                await consultar("/api/auth/reautenticar", {
                  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ otp }),
                });
                setOtp("");
                setMensaje("Identidad confirmada. Ya puede firmar los documentos.");
              });
            }}>
              <div className="space-y-1.5">
                <Label htmlFor="otp-firma">Código enviado a su correo</Label>
                <Input id="otp-firma" value={otp} onChange={(e) => setOtp(e.target.value)}
                  inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required />
              </div>
              <Button variant="outline" disabled={ocupado} type="button" onClick={() => void procesar(async () => {
                await consultar("/api/auth/reautenticar", {
                  method: "POST", headers: { "Content-Type": "application/json" }, body: "{}",
                });
                setMensaje("Enviamos un código de 6 dígitos a su correo institucional. Vence en 5 minutos.");
              })}>Enviar código</Button>
              <Button disabled={ocupado || otp.length !== 6} type="submit">Confirmar identidad</Button>
            </form>
          )}

          {expediente.documentos.length > 0 && (
            <ul className="space-y-2">
              {expediente.documentos.map((documento) => {
                const ruta = "/api/emision/documentos/" + documento.id;
                return (
                  <li key={documento.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3">
                    <div>
                      <p className="font-medium">{documento.tipo === "ACTA" ? "Acta consolidada" : "Título universitario"}</p>
                      <p className="text-sm text-muted-foreground">
                        {documento.numero ? documento.numero + " · " : ""}{documento.firmado ? "Firmado" : "Sin firma"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <a href={ruta} className="rounded-md px-2 py-1 text-sm underline underline-offset-4">Descargar PDF</a>
                      <Button variant="outline" size="sm" disabled={ocupado} onClick={() => void procesar(async () => {
                        const { integro } = await consultar<{ integro: boolean }>(ruta + "/integridad");
                        if (!integro) throw new Error("El PDF no coincide con el documento emitido.");
                        setMensaje("El PDF coincide con el documento emitido.");
                      })}>Comprobar documento</Button>
                      {emitir && expediente.estado === "APROBADA" && !documento.firmado && (
                        <Button size="sm" disabled={ocupado || (documento.tipo === "TITULO" && !actaFirmada)}
                          onClick={() => void procesar(() => mutar(ruta + "/firmar", expediente.tramiteId, "Firma registrada."))}>
                          Firmar
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {emitir && requiereFirma && !actaFirmada && <p className="text-sm text-muted-foreground">Firme el acta antes del título.</p>}
          {registrar && (expediente.estado === "TITULO_EMITIDO" || expediente.estado === "OBSERVADA_SNIESE") && (
            <Button disabled={ocupado} onClick={() => void procesar(async () => {
              const r = await consultar<{ estado: string; numeroRegistro: string | null }>("/api/sniese/remitir", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ tramiteId: expediente.tramiteId }),
              });
              await cargar(expediente.tramiteId);
              setMensaje(r.numeroRegistro ? "Registrado en el SNIESE con el número " + r.numeroRegistro + "."
                : r.estado === "PENDIENTE" ? "El SNIESE no respondió; la remisión quedó en cola de reintentos."
                : "El SNIESE devolvió observaciones. Revíselas en el panel SNIESE.");
            })}>
              Remitir al SNIESE
            </Button>
          )}
          {registrar && (expediente.estado === "REGISTRADA" || expediente.estado === "LISTA_PARA_ENTREGA") && (
            <Button disabled={ocupado} onClick={() => void procesar(() =>
              mutar("/api/entrega/" + expediente.tramiteId + "/habilitar", expediente.tramiteId, "Entrega habilitada."))}>
              Habilitar entrega
            </Button>
          )}
        </section>
      )}
    </div>
  );
}
