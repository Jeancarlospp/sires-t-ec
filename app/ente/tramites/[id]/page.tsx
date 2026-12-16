"use client";

// Expediente del Ente: lee GET /api/tramites/:id y ejecuta las acciones de verificación.
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface Detalle {
  id: string;
  codigo: string;
  estado: string;
  intentos: number;
  aprobadoPor: string | null;
  tomadoPor: string | null;
  creadoEn: string;
  actualizadoEn: string;
  intentosRestantes: number;
  estudiante: {
    nombres: string;
    apellidos: string;
    correo: string;
    carreraId: string;
  };
  documentos: {
    id: string;
    tipo: string;
    nombre: string;
    mime: string;
    bytes: number;
  }[];
  observaciones: {
    id: string;
    descripcion: string;
    documentoId: string | null;
    respondida: boolean;
    respuesta: string | null;
  }[];
  checklist: { item: string; conforme: boolean; verificadoPor: string | null }[];
  historial: {
    id: string;
    de: string | null;
    a: string;
    actorId: string | null;
    conMotivo: boolean;
    motivo: string | null;
    creadoEn: string;
  }[];
}

const ITEMS_POR_DEFECTO = ["Identidad", "Documentos", "Requisitos académicos"];

export default function TramiteDetallePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [detalle, setDetalle] = useState<Detalle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState(false);

  const [items, setItems] = useState<{ item: string; conforme: boolean }[]>(
    ITEMS_POR_DEFECTO.map((item) => ({ item, conforme: false })),
  );
  const [cedula, setCedula] = useState("");
  const [textoObservacion, setTextoObservacion] = useState("");
  const [documentoObservado, setDocumentoObservado] = useState("");
  const [motivo, setMotivo] = useState("");

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const res = await fetch(`/api/tramites/${id}`, { credentials: "same-origin" });
      if (!res.ok) {
        const cuerpo = (await res.json().catch(() => null)) as {
          error?: { mensaje?: string };
        } | null;
        setError(cuerpo?.error?.mensaje ?? `No se pudo cargar el expediente (${res.status})`);
        setDetalle(null);
        return;
      }
      const datos = (await res.json()) as Detalle;
      setDetalle(datos);
      setItems(
        datos.checklist.length > 0
          ? datos.checklist.map((c) => ({ item: c.item, conforme: c.conforme }))
          : ITEMS_POR_DEFECTO.map((item) => ({ item, conforme: false })),
      );
    } catch {
      setError("No se pudo conectar con el servidor");
    } finally {
      setCargando(false);
    }
  }, [id]);

  // La carga inicial se suscribe a la API: el estado se actualiza en el callback
  // de la promesa, no de forma síncrona dentro del efecto.
  useEffect(() => {
    void Promise.resolve().then(() => cargar());
  }, [cargar]);

  async function ejecutar(ruta: string, method: string, cuerpo?: unknown) {
    setOcupado(true);
    setError(null);
    try {
      const res = await fetch(`/api/tramites/${id}/${ruta}`, {
        method,
        credentials: "same-origin",
        headers: cuerpo === undefined ? undefined : { "Content-Type": "application/json" },
        body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      });
      if (!res.ok) {
        const respuesta = (await res.json().catch(() => null)) as {
          error?: { codigo?: string; mensaje?: string };
        } | null;
        setError(
          `${respuesta?.error?.codigo ?? `Error ${res.status}`}: ${respuesta?.error?.mensaje ?? "sin detalle"}`,
        );
        return false;
      }
      await cargar();
      return true;
    } catch {
      setError("No se pudo conectar con el servidor");
      return false;
    } finally {
      setOcupado(false);
    }
  }

  if (cargando) return <main className="p-6 text-sm text-muted-foreground">Cargando…</main>;

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/ente/bandeja"
            className={buttonVariants({ variant: "link", size: "sm" })}
          >
            ← Bandeja
          </Link>
          <h1 className="text-2xl font-semibold">{detalle?.codigo ?? "Expediente"}</h1>
        </div>
        {detalle ? <Badge variant="outline">{detalle.estado}</Badge> : null}
      </div>

      {error ? (
        <Card className="border-destructive">
          <CardContent className="pt-6 text-sm text-destructive">{error}</CardContent>
        </Card>
      ) : null}

      {detalle ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Solicitud</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
              <p><strong>Estudiante:</strong> {detalle.estudiante.nombres} {detalle.estudiante.apellidos}</p>
              <p><strong>Carrera:</strong> {detalle.estudiante.carreraId}</p>
              <p><strong>Recibido:</strong> {new Date(detalle.creadoEn).toLocaleString("es-EC")}</p>
              <p><strong>Intentos:</strong> {detalle.intentos} de 5 ({detalle.intentosRestantes} restantes)</p>
              <p><strong>Aprobado por:</strong> {detalle.aprobadoPor ?? "—"}</p>
              <p><strong>Tomado por:</strong> {detalle.tomadoPor ?? "—"}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Documentos y acciones</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="space-y-1 text-sm">
                {detalle.documentos.map((doc) => (
                  <li key={doc.id} className="flex items-center justify-between gap-3">
                    <span>{doc.tipo}: {doc.nombre} ({doc.mime})</span>
                    <a
                      className="text-sm underline"
                      href={`/api/tramites/${id}/documentos/${doc.id}`}
                    >
                      Descargar
                    </a>
                  </li>
                ))}
                {detalle.documentos.length === 0 ? (
                  <li className="text-muted-foreground">Sin documentos cargados.</li>
                ) : null}
              </ul>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  disabled={ocupado}
                  onClick={() => void ejecutar("tomar", "POST")}
                >
                  Tomar trámite
                </Button>
                <Button
                  disabled={ocupado || detalle.estado !== "EN_VERIFICACION"}
                  onClick={() => void ejecutar("aprobar", "POST")}
                >
                  Aprobar
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Lista de control</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-2">
                {items.map((item, i) => (
                  <label key={item.item} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={item.conforme}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x, j) => (j === i ? { ...x, conforme: e.target.checked } : x)),
                        )
                      }
                    />
                    {item.item}
                  </label>
                ))}
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <label className="flex flex-col gap-1 text-xs">
                  Cédula / pasaporte observado
                  <Input
                    className="w-56"
                    value={cedula}
                    onChange={(e) => setCedula(e.target.value)}
                    placeholder="Identificación del documentado"
                  />
                </label>
                <Button
                  variant="outline"
                  disabled={ocupado}
                  onClick={() =>
                    void ejecutar("checklist", "PUT", {
                      items,
                      ...(cedula ? { cedula } : {}),
                    })
                  }
                >
                  Guardar lista
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Observaciones</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <ul className="space-y-2 text-sm">
                {detalle.observaciones.map((obs) => (
                  <li key={obs.id} className="rounded-md border p-2">
                    <p>{obs.descripcion}</p>
                    <p className="text-muted-foreground text-xs">
                      {obs.respondida ? `Respondida: ${obs.respuesta ?? "sí"}` : "Pendiente"}
                    </p>
                  </li>
                ))}
                {detalle.observaciones.length === 0 ? (
                  <li className="text-muted-foreground">Sin observaciones.</li>
                ) : null}
              </ul>
              <Textarea
                value={textoObservacion}
                onChange={(e) => setTextoObservacion(e.target.value)}
                placeholder="Describa la inconsistencia por documento o requisito"
              />
              <div className="flex flex-wrap items-end gap-2">
                <label className="flex flex-col gap-1 text-xs">
                  Documento observado
                  <select
                    className="border-input bg-background h-8 rounded-md border px-2 text-sm"
                    value={documentoObservado}
                    onChange={(e) => setDocumentoObservado(e.target.value)}
                  >
                    <option value="">Ninguno</option>
                    {detalle.documentos.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.tipo}: {doc.nombre}
                      </option>
                    ))}
                  </select>
                </label>
                <Button
                  variant="outline"
                  disabled={ocupado || textoObservacion.trim().length < 5}
                  onClick={async () => {
                    const ok = await ejecutar("observaciones", "POST", {
                      descripcion: textoObservacion,
                      ...(documentoObservado ? { documentoId: documentoObservado } : {}),
                    });
                    if (ok) setTextoObservacion("");
                  }}
                >
                  Registrar observación
                </Button>
              </div>
            </CardContent>
          </Card>

          {detalle.estado === "ATENCION_PRESENCIAL" ? (
            <Card>
              <CardHeader>
                <CardTitle>Atención presencial (RF-36)</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Textarea
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Motivo de la decisión"
                />
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    disabled={ocupado || motivo.trim().length < 5}
                    onClick={() => void ejecutar("resolver-atencion", "POST", { accion: "reanudar", motivo })}
                  >
                    Reanudar verificación
                  </Button>
                  <Button
                    variant="destructive"
                    disabled={ocupado || motivo.trim().length < 5}
                    onClick={() => void ejecutar("resolver-atencion", "POST", { accion: "cerrar", motivo })}
                  >
                    Cerrar trámite
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Historial</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="space-y-2 text-sm">
                {detalle.historial.map((h) => (
                  <li key={h.id} className="flex flex-wrap gap-2 border-l-2 pl-3">
                    <span className="text-muted-foreground">
                      {new Date(h.creadoEn).toLocaleString("es-EC")}
                    </span>
                    <span>{h.de ?? "—"} → {h.a}</span>
                    <span className="text-muted-foreground">por {h.actorId ?? "sistema"}</span>
                    {h.motivo ? <span className="italic">“{h.motivo}”</span> : null}
                  </li>
                ))}
                {detalle.historial.length === 0 ? (
                  <li className="text-muted-foreground">Sin cambios registrados.</li>
                ) : null}
              </ol>
            </CardContent>
          </Card>
        </>
      ) : null}
    </main>
  );
}
