"use client";

// Detalle del trámite para su titular (RF-07, RF-12, RF-23, RF-25, RF-35). Si el trámite es de
// otra persona, el servidor responde 403 y aquí solo se muestra ese error (RF-02, CTL-06).
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useState } from "react";
import { DocumentoUpload } from "@/components/documento-upload";
import { ErrorAlert } from "@/components/error-alert";
import { EstadoBadge, INFO_ESTADO } from "@/components/estado-badge";
import { fechaHora, Timeline } from "@/components/timeline";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useCarga } from "@/components/use-carga";
import {
  codigoDe,
  emisionApi,
  mensajeDe,
  tramitesApi,
  type DocumentoEmitido,
  type TramiteDetalle,
} from "@/lib/api";
import { aDocumento, tamanoLegible } from "@/lib/api/archivos";
import type { EstadoTramite } from "@/lib/contracts/tramite";

const CON_TITULO: readonly EstadoTramite[] = ["LISTA_PARA_ENTREGA", "ENTREGADA", "FINALIZADA"];
const POR_CONFIRMAR: readonly EstadoTramite[] = ["LISTA_PARA_ENTREGA", "ENTREGADA"];

/** El historial puede no traer la creación (solo la bitácora la tiene): se agrega con creadoEn. */
function conCreacion(t: TramiteDetalle) {
  if (t.historial.some((h) => h.de === null)) return t.historial;
  return [{ id: "creacion", de: null, a: "ENVIADA", creadoEn: t.creadoEn }, ...t.historial];
}

interface Vista {
  tramite: TramiteDetalle;
  emitidos: DocumentoEmitido[];
}

export default function DetalleTramite() {
  const { id } = useParams<{ id: string }>();
  const cargar = useCallback(async (): Promise<Vista> => {
    const tramite = await tramitesApi.detalle(id);
    const emitidos = CON_TITULO.includes(tramite.estado)
      ? await emisionApi.documentos(id).catch(() => [])
      : [];
    return { tramite, emitidos };
  }, [id]);
  const { datos, error, cargando, recargar } = useCarga(cargar);

  if (cargando && !datos) return <p className="text-muted-foreground text-sm">Cargando el trámite…</p>;
  if (error || !datos) {
    return (
      <div className="space-y-4">
        <ErrorAlert codigo={codigoDe(error)} mensaje={mensajeDe(error)} />
        <Link href="/inicio" className={buttonVariants({ variant: "outline" })}>
          Volver a mis trámites
        </Link>
      </div>
    );
  }

  const { tramite: t, emitidos } = datos;
  const info = INFO_ESTADO[t.estado];

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/inicio" className="text-muted-foreground text-xs underline">
            ← Mis trámites
          </Link>
          <h1 className="mt-1 font-mono text-2xl font-semibold">{t.codigo}</h1>
        </div>
        <EstadoBadge estado={t.estado} className="text-sm" />
      </div>

      <Card className="border-sky-200 bg-sky-50/50">
        <CardContent className="py-4">
          <p className="text-sm">
            <span className="font-medium">Siguiente paso: </span>
            {info?.siguientePaso}
          </p>
        </CardContent>
      </Card>

      {t.estado === "OBSERVADA" ? <Subsanar tramite={t} onListo={recargar} /> : null}

      {t.estado === "ATENCION_PRESENCIAL" ? (
        <ErrorAlert
          codigo="INTENTOS_AGOTADOS"
          mensaje="Usaste los 5 intentos de subsanación en línea. Acércate a Secretaría General con tus documentos originales."
        />
      ) : null}

      {CON_TITULO.includes(t.estado) ? (
        <Entrega tramite={t} emitidos={emitidos} onListo={recargar} />
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Comprobante de recepción</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Código</dt>
                <dd className="font-mono">{t.codigo}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Recibido</dt>
                <dd>{fechaHora(t.creadoEn)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Carrera</dt>
                <dd>{t.carreraId}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Intentos de subsanación restantes</dt>
                <dd>{t.intentosRestantes}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Historial</CardTitle>
          </CardHeader>
          <CardContent>
            <Timeline pasos={conCreacion(t)} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Documentos enviados</CardTitle>
          <CardDescription>Se conservan todos, también los que reemplazaste al subsanar.</CardDescription>
        </CardHeader>
        <CardContent>
          {t.documentos.length === 0 ? (
            <p className="text-muted-foreground text-sm">Sin documentos.</p>
          ) : (
            <ul className="divide-y text-sm">
              {t.documentos.map((d) => (
                <li key={d.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <span>
                    <span className="font-medium">{d.tipo}</span> · {d.nombre}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {tamanoLegible(d.bytes)} · {fechaHora(d.creadoEn)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}

function Subsanar({ tramite, onListo }: { tramite: TramiteDetalle; onListo: () => void }) {
  const pendientes = tramite.observaciones.filter((o) => !o.respondida);
  const [respuestas, setRespuestas] = useState<Record<string, string>>({});
  const [archivos, setArchivos] = useState<Record<string, File | null>>({});
  const [error, setError] = useState<unknown>(null);
  const [enviando, setEnviando] = useState(false);

  const completas = pendientes.every((o) => (respuestas[o.id] ?? "").trim().length > 0);

  async function reenviar(ev: React.FormEvent) {
    ev.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      const cuerpo = await Promise.all(
        pendientes.map(async (o) => {
          const archivo = archivos[o.id];
          return {
            observacionId: o.id,
            respuesta: (respuestas[o.id] ?? "").trim(),
            ...(archivo ? { documento: await aDocumento("SUBSANACION", archivo) } : {}),
          };
        }),
      );
      await tramitesApi.reenviar(tramite.id, cuerpo);
      onListo();
    } catch (e) {
      setError(e);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Card className="border-amber-300">
      <CardHeader>
        <CardTitle>Observaciones por responder</CardTitle>
        <CardDescription>
          Responde cada una y reenvía. Te quedan <strong>{tramite.intentosRestantes}</strong> de 5 intentos;
          si se agotan, el trámite pasa a atención presencial.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={reenviar} className="space-y-5">
          {pendientes.map((o, i) => (
            <div key={o.id} className="space-y-2 rounded-lg border p-4">
              <p className="text-sm">
                <span className="font-medium">Observación {i + 1}: </span>
                {o.descripcion}
              </p>
              <Textarea
                aria-label={`Respuesta a la observación ${i + 1}`}
                placeholder="Explica qué corregiste"
                maxLength={1000}
                value={respuestas[o.id] ?? ""}
                disabled={enviando}
                onChange={(ev) => setRespuestas((r) => ({ ...r, [o.id]: ev.target.value }))}
              />
              <DocumentoUpload
                etiqueta="Documento corregido (opcional)"
                archivo={archivos[o.id] ?? null}
                deshabilitado={enviando}
                onCambio={(archivo) => setArchivos((a) => ({ ...a, [o.id]: archivo }))}
              />
            </div>
          ))}
          {error ? <ErrorAlert codigo={codigoDe(error)} mensaje={mensajeDe(error)} /> : null}
          <div className="flex justify-end">
            <Button type="submit" disabled={!completas || enviando || pendientes.length === 0}>
              {enviando ? "Reenviando…" : "Reenviar solicitud"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function Entrega({
  tramite,
  emitidos,
  onListo,
}: {
  tramite: TramiteDetalle;
  emitidos: DocumentoEmitido[];
  onListo: () => void;
}) {
  const titulo = emitidos.find((d) => d.tipo === "TITULO") ?? null;
  const [error, setError] = useState<unknown>(null);
  const [ocupado, setOcupado] = useState(false);

  async function accion(fn: () => Promise<unknown>, recargar: boolean) {
    setOcupado(true);
    setError(null);
    try {
      await fn();
      if (recargar) onListo();
    } catch (e) {
      setError(e);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Card className="relative overflow-hidden border-verificado/40 before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-verificado">
      <CardHeader>
        <CardTitle>Tu título</CardTitle>
        <CardDescription>
          Título electrónico firmado y registrado en el SNIESE. Su huella SHA-256 permite a cualquiera
          comprobar que no fue modificado.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {titulo ? (
          <dl className="space-y-1 text-sm">
            {titulo.numero ? (
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Número</dt>
                <dd className="font-mono">{titulo.numero}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-muted-foreground">Huella SHA-256</dt>
              <dd className="font-mono text-xs break-all">{titulo.sha256}</dd>
            </div>
          </dl>
        ) : (
          <p className="text-muted-foreground text-sm">El título todavía no está disponible para descarga.</p>
        )}
        {error ? <ErrorAlert codigo={codigoDe(error)} mensaje={mensajeDe(error)} /> : null}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={!titulo || ocupado}
            onClick={() => titulo && accion(() => emisionApi.descargar(titulo.id), false)}
          >
            Descargar título (PDF)
          </Button>
          {POR_CONFIRMAR.includes(tramite.estado) ? (
            <Button
              disabled={!titulo || ocupado}
              onClick={() => accion(() => emisionApi.confirmarEntrega(tramite.id), true)}
            >
              Confirmar que lo recibí
            </Button>
          ) : null}
          {titulo ? (
            <Link
              href="/verificar"
              className="inline-flex h-8 items-center rounded-lg px-2.5 text-sm font-medium text-tinta underline-offset-4 hover:underline"
            >
              Verificador público
            </Link>
          ) : null}
        </div>
        {titulo ? (
          <p className="text-muted-foreground text-xs">
            Comparte el PDF con quien necesite validarlo: en el verificador público obtendrá la confirmación del registro sin pedirte datos personales.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
