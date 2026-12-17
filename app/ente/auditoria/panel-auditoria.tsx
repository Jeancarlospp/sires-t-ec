"use client";

import { useCallback, useEffect, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

/* ---------- Tipos de las respuestas de la API (locales) ---------- */

type Testigo = "CONTRALORIA" | "SNIESE";

type Veredicto =
  | "INTEGRA"
  | "CADENA_ROTA"
  | "ANCLAJE_NO_COINCIDE"
  | "SIN_CONFIRMAR";

type Verificacion = {
  veredicto: Veredicto;
  cadena: {
    integra: boolean;
    total: number;
    huella: { secuencia: number; hash: string } | null;
    problema: {
      secuencia: number;
      tipo: "SECUENCIA_FALTANTE" | "ENLACE_ROTO" | "HASH_NO_COINCIDE";
      detalle: string;
    } | null;
  };
  anclajes: {
    testigo: Testigo;
    secuencia: number;
    hash: string;
    ancladaEn: string;
  }[];
  diferencias: {
    testigo: Testigo;
    secuencia: number;
    tipo:
      | "EVENTO_ANCLADO_NO_EXISTE"
      | "HASH_NO_COINCIDE"
      | "ANCLAJE_PERDIDO";
    hashAnclado: string;
    hashActual: string | null;
    detalle: string;
  }[];
  testigosNoDisponibles: Testigo[];
  verificadoEn: string;
};

type Anclaje = {
  huella: { secuencia: number; hash: string } | null;
  enviadoA?: string;
  ancladaEn?: string;
};

type Conciliacion = {
  diferencias: {
    tipo: string;
    tramiteId: string | null;
    numeroTitulo: string | null;
    detalle: string;
  }[];
  totales: {
    tramites: number;
    titulos: number;
    registros: number;
    eventos: number;
  };
  revisadoEn: string;
};

type Alteracion = { modo: string; secuencia: number; detalle: string };

type Evento = {
  secuencia: number;
  tramiteId: string | null;
  tipo: string;
  actorId: string | null;
  resultado: "ok" | "rechazado" | "error";
  origen: string;
  datos: string;
  creadoEn: string;
  prevHash: string;
  hash: string;
};

/* ---------- Utilidades ---------- */

class ErrorApi extends Error {
  constructor(
    public readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

async function llamar<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store", ...init });
  } catch {
    throw new ErrorApi(0, "No se pudo conectar con el servidor");
  }
  let cuerpo: unknown = null;
  try {
    cuerpo = await res.json();
  } catch {
    // respuesta sin cuerpo JSON
  }
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new ErrorApi(
        res.status,
        "Necesitas una sesión del Ente con el permiso auditar",
      );
    }
    const mensaje =
      (cuerpo as { error?: { mensaje?: string } } | null)?.error?.mensaje ??
      `Error ${res.status}`;
    throw new ErrorApi(res.status, mensaje);
  }
  return cuerpo as T;
}

function mensajeDe(e: unknown): string {
  return e instanceof Error ? e.message : "Ocurrió un error inesperado";
}

const corto = (hash: string | null | undefined, n = 12) =>
  hash ? hash.slice(0, n) : "—";

const idCorto = (id: string | null) => (id ? id.slice(-8) : "—");

const fecha = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString("es-EC", { dateStyle: "short", timeStyle: "medium" });
};

const NOMBRE_TESTIGO: Record<Testigo, string> = {
  CONTRALORIA: "la Contraloría",
  SNIESE: "el SNIESE",
};

const ETIQUETA_TESTIGO: Record<Testigo, string> = {
  CONTRALORIA: "Contraloría",
  SNIESE: "SNIESE",
};

const TIPO_DIFERENCIA: Record<string, string> = {
  TITULO_SIN_TRAMITE: "Título sin trámite",
  TITULO_SIN_APROBACION: "Firmado sin aprobación previa",
  FIRMA_SIN_EVENTO: "Firma sin rastro en la bitácora",
  APROBO_Y_FIRMO_LA_MISMA_PERSONA: "Aprobó y firmó la misma persona",
  APROBADOR_NO_COINCIDE: "El aprobador no coincide",
  FIRMANTE_NO_COINCIDE: "El firmante no coincide",
  ENTREGADO_SIN_REGISTRO: "Entregado sin registro en el SNIESE",
  NUMERO_DUPLICADO: "Número de título repetido",
  NUMERO_FALTANTE: "Salto en la numeración",
  ESTADO_SIN_EVENTO: "Estado sin evento en la bitácora",
  ESTADO_NO_COINCIDE: "Estado distinto al de la bitácora",
};

const claveVerde =
  "border-emerald-600/40 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200";
const claveAmbar =
  "border-amber-500/50 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200";

function Mono({ children }: { children: React.ReactNode }) {
  return <span className="font-mono text-xs">{children}</span>;
}

function AlertaError({ mensaje }: { mensaje: string | null }) {
  if (!mensaje) return null;
  return (
    <Alert variant="destructive" className="mt-4">
      <AlertTitle>No se pudo completar la acción</AlertTitle>
      <AlertDescription>{mensaje}</AlertDescription>
    </Alert>
  );
}

/* ---------- Panel ---------- */

export function PanelAuditoria() {
  // Verificación
  const [verif, setVerif] = useState<Verificacion | null>(null);
  const [cargandoVerif, setCargandoVerif] = useState(false);
  const [errorVerif, setErrorVerif] = useState<string | null>(null);

  // Anclaje
  const [anclaje, setAnclaje] = useState<Anclaje | null>(null);
  const [cargandoAnclaje, setCargandoAnclaje] = useState(false);
  const [errorAnclaje, setErrorAnclaje] = useState<string | null>(null);

  // Demostración
  const [demoActiva, setDemoActiva] = useState(true);
  const [dialogo, setDialogo] = useState<"simple" | "recalcular" | null>(null);
  const [cargandoDemo, setCargandoDemo] = useState(false);
  const [errorDemo, setErrorDemo] = useState<string | null>(null);
  const [alteracion, setAlteracion] = useState<Alteracion | null>(null);

  // Conciliación
  const [concil, setConcil] = useState<Conciliacion | null>(null);
  const [cargandoConcil, setCargandoConcil] = useState(false);
  const [errorConcil, setErrorConcil] = useState<string | null>(null);

  // Eventos
  const [eventos, setEventos] = useState<Evento[] | null>(null);
  const [filtro, setFiltro] = useState("");
  const [cargandoEventos, setCargandoEventos] = useState(false);
  const [errorEventos, setErrorEventos] = useState<string | null>(null);

  const verificar = async () => {
    setCargandoVerif(true);
    setErrorVerif(null);
    try {
      setVerif(await llamar<Verificacion>("/api/auditoria/verificar"));
    } catch (e) {
      setErrorVerif(mensajeDe(e));
    } finally {
      setCargandoVerif(false);
    }
  };

  const anclar = async () => {
    setCargandoAnclaje(true);
    setErrorAnclaje(null);
    try {
      setAnclaje(
        await llamar<Anclaje>("/api/auditoria/anclar", { method: "POST" }),
      );
    } catch (e) {
      setErrorAnclaje(
        e instanceof ErrorApi && e.status === 500
          ? "No se pudo enviar la huella a la Contraloría. Revisa que el servicio de correo esté activo"
          : mensajeDe(e),
      );
    } finally {
      setCargandoAnclaje(false);
    }
  };

  const alterar = async (modo: "simple" | "recalcular") => {
    setCargandoDemo(true);
    setErrorDemo(null);
    try {
      setAlteracion(
        await llamar<Alteracion>("/api/auditoria/demo/alterar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ modo }),
        }),
      );
      setDialogo(null);
    } catch (e) {
      if (e instanceof ErrorApi && e.status === 404) {
        setDemoActiva(false);
      } else {
        setErrorDemo(mensajeDe(e));
      }
      setDialogo(null);
    } finally {
      setCargandoDemo(false);
    }
  };

  const conciliar = async () => {
    setCargandoConcil(true);
    setErrorConcil(null);
    try {
      setConcil(await llamar<Conciliacion>("/api/auditoria/conciliacion"));
    } catch (e) {
      setErrorConcil(mensajeDe(e));
    } finally {
      setCargandoConcil(false);
    }
  };

  const cargarEventos = useCallback(async (tramiteId: string) => {
    setCargandoEventos(true);
    setErrorEventos(null);
    try {
      const params = new URLSearchParams({ limite: "50" });
      if (tramiteId.trim()) params.set("tramiteId", tramiteId.trim());
      const r = await llamar<{ eventos: Evento[] }>(
        `/api/auditoria/eventos?${params.toString()}`,
      );
      setEventos(r.eventos);
    } catch (e) {
      setErrorEventos(mensajeDe(e));
    } finally {
      setCargandoEventos(false);
    }
  }, []);

  useEffect(() => {
    // Carga inicial de eventos al abrir la página
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargarEventos("");
  }, [cargarEventos]);

  const sinCoincidencia = (testigo: Testigo, secuencia: number) =>
    verif?.diferencias.some(
      (d) => d.testigo === testigo && d.secuencia === secuencia,
    ) ?? false;

  const difsAltera = (verif?.diferencias ?? []).filter(
    (d) => d.tipo !== "ANCLAJE_PERDIDO",
  );
  const difsPerdidas = (verif?.diferencias ?? []).filter(
    (d) => d.tipo === "ANCLAJE_PERDIDO",
  );
  const testigoDelFraude = difsAltera[0]?.testigo;
  const motivoSinConfirmar = !verif
    ? ""
    : verif.testigosNoDisponibles.length > 0
      ? `No se pudo consultar ${verif.testigosNoDisponibles
          .map((t) => (t === "CONTRALORIA" ? "a la Contraloría" : "al SNIESE"))
          .join(" ni ")}: sin su confirmación, la integridad no está garantizada.`
      : verif.anclajes.length === 0
        ? "Ningún testigo tiene huellas todavía: ancla la huella del día antes de verificar."
        : "La cadena parece íntegra, pero ningún testigo la confirma.";

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Auditoría de la bitácora
        </h1>
        <p className="text-base text-muted-foreground">
          Cada acción queda encadenada con la anterior y su huella se entrega al
          SNIESE y a la Contraloría
        </p>
      </header>

      {/* 2. Estado de la cadena */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Estado de la cadena</CardTitle>
          <CardDescription>
            Recalcula toda la bitácora y la compara con las huellas que tienen
            los testigos externos.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div>
            <Button size="lg" onClick={verificar} disabled={cargandoVerif}>
              {cargandoVerif ? "Verificando…" : "Verificar integridad"}
            </Button>
          </div>

          <AlertaError mensaje={errorVerif} />

          {verif && (
            <>
              {verif.veredicto === "INTEGRA" && (
                <Alert className={claveVerde}>
                  <AlertTitle className="text-lg">
                    Íntegra: coincide con las huellas de los testigos
                  </AlertTitle>
                  <AlertDescription className="text-emerald-800 dark:text-emerald-300">
                    Ningún evento fue alterado ni eliminado.
                  </AlertDescription>
                </Alert>
              )}
              {verif.veredicto === "CADENA_ROTA" && (
                <Alert variant="destructive">
                  <AlertTitle className="text-lg">
                    Cadena rota en el evento{" "}
                    {verif.cadena.problema?.secuencia ?? "desconocido"}
                  </AlertTitle>
                  <AlertDescription>
                    {verif.cadena.problema?.detalle ??
                      "La cadena de huellas no se puede reconstruir."}
                  </AlertDescription>
                </Alert>
              )}
              {verif.veredicto === "SIN_CONFIRMAR" && (
                <Alert className={claveAmbar}>
                  <AlertTitle className="text-lg">
                    Integridad sin confirmar
                  </AlertTitle>
                  <AlertDescription className="text-amber-800 dark:text-amber-300">
                    {motivoSinConfirmar}
                  </AlertDescription>
                </Alert>
              )}
              {verif.veredicto === "ANCLAJE_NO_COINCIDE" && (
                <Alert variant="destructive">
                  <AlertTitle className="text-lg">
                    Posible fraude interno
                  </AlertTitle>
                  <AlertDescription>
                    {difsAltera.length > 0 && (
                      <p>
                        La cadena parece íntegra, pero no coincide con la huella
                        que tiene{" "}
                        {testigoDelFraude
                          ? NOMBRE_TESTIGO[testigoDelFraude]
                          : "un testigo externo"}
                        : alguien la alteró y la recalculó.
                      </p>
                    )}
                    {difsPerdidas.map((d, i) => (
                      <p key={`${d.testigo}-${d.secuencia}-${i}`}>
                        {d.detalle}
                      </p>
                    ))}
                  </AlertDescription>
                </Alert>
              )}

              {verif.testigosNoDisponibles.length > 0 &&
                verif.veredicto !== "SIN_CONFIRMAR" && (
                <Alert className={claveAmbar}>
                  <AlertTitle>Testigo sin respuesta</AlertTitle>
                  <AlertDescription className="text-amber-800 dark:text-amber-300">
                    {verif.testigosNoDisponibles
                      .map(
                        (t) =>
                          `No se pudo consultar a ${ETIQUETA_TESTIGO[t]}: la integridad frente a ese testigo no está confirmada.`,
                      )
                      .join(" ")}
                  </AlertDescription>
                </Alert>
              )}

              <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-lg border p-3">
                  <dt className="text-sm text-muted-foreground">
                    Total de eventos
                  </dt>
                  <dd className="text-2xl font-semibold">
                    {verif.cadena.total}
                  </dd>
                </div>
                <div className="rounded-lg border p-3">
                  <dt className="text-sm text-muted-foreground">
                    Huella actual
                  </dt>
                  <dd className="text-base">
                    {verif.cadena.huella ? (
                      <>
                        evento {verif.cadena.huella.secuencia} ·{" "}
                        <span className="font-mono">
                          {corto(verif.cadena.huella.hash)}
                        </span>
                      </>
                    ) : (
                      "Sin eventos"
                    )}
                  </dd>
                </div>
              </dl>

              <div>
                <h3 className="mb-2 text-sm font-medium">
                  Huellas entregadas a terceros
                </h3>
                {verif.anclajes.length === 0 ? (
                  difsPerdidas.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      Todavía no hay huellas entregadas. Usa “Cerrar el día”
                      para anclar la primera.
                    </p>
                  )
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Testigo</TableHead>
                        <TableHead>Evento</TableHead>
                        <TableHead>Huella</TableHead>
                        <TableHead>Fecha</TableHead>
                        <TableHead>Resultado</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {verif.anclajes.map((a) => {
                        const mal = sinCoincidencia(a.testigo, a.secuencia);
                        return (
                          <TableRow
                            key={`${a.testigo}-${a.secuencia}-${a.ancladaEn}`}
                          >
                            <TableCell>{ETIQUETA_TESTIGO[a.testigo]}</TableCell>
                            <TableCell>{a.secuencia}</TableCell>
                            <TableCell>
                              <Mono>{corto(a.hash)}</Mono>
                            </TableCell>
                            <TableCell>{fecha(a.ancladaEn)}</TableCell>
                            <TableCell>
                              {mal ? (
                                <Badge variant="destructive">No coincide</Badge>
                              ) : (
                                <Badge className="bg-emerald-600 text-white">
                                  Coincide
                                </Badge>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
                {difsPerdidas.length > 0 && (
                  <div className="mt-3">
                    <h4 className="mb-1 text-sm font-medium text-destructive">
                      Huellas entregadas que el testigo ya no tiene
                    </h4>
                    <ul className="list-disc pl-5 text-sm">
                      {difsPerdidas.map((d, i) => (
                        <li key={`${d.testigo}-${d.secuencia}-${i}`}>
                          {ETIQUETA_TESTIGO[d.testigo]}, evento {d.secuencia}:{" "}
                          {d.detalle}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <p className="text-xs text-muted-foreground">
                Verificado el {fecha(verif.verificadoEn)}
              </p>
            </>
          )}
        </CardContent>
      </Card>

      {/* 3. Acciones */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Acciones</CardTitle>
          <CardDescription>
            Entrega la huella actual de la cadena a un tercero para que nadie
            pueda cambiar el pasado sin que se note.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={anclar} disabled={cargandoAnclaje}>
            {cargandoAnclaje
              ? "Anclando…"
              : "Cerrar el día: anclar la huella en la Contraloría"}
          </Button>
          <AlertaError mensaje={errorAnclaje} />
          {anclaje && (
            <div className="mt-4 rounded-lg border p-3 text-sm">
              {anclaje.huella ? (
                <p>
                  Huella del evento{" "}
                  <strong>{anclaje.huella.secuencia}</strong> (
                  <Mono>{corto(anclaje.huella.hash)}</Mono>) entregada a{" "}
                  <strong>{anclaje.enviadoA ?? "la Contraloría"}</strong>
                  {anclaje.ancladaEn ? ` el ${fecha(anclaje.ancladaEn)}` : ""}.
                </p>
              ) : (
                <p>La bitácora todavía no tiene eventos que anclar.</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 4. Prueba de resistencia (CTL-18) */}
      {demoActiva ? (
        <Card className="ring-2 ring-amber-500/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              Prueba de resistencia de la bitácora
              <Badge variant="outline" className="border-amber-500 text-amber-700">
                Ejercicio controlado
              </Badge>
            </CardTitle>
            <CardDescription>
              Reproduce a un funcionario con acceso a la base que modifica la
              bitácora sin pasar por la aplicación, para comprobar que se detecta.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="outline"
                disabled={cargandoDemo}
                onClick={() => setDialogo("simple")}
              >
                Alterar un evento
              </Button>
              <Button
                variant="outline"
                disabled={cargandoDemo}
                onClick={() => setDialogo("recalcular")}
              >
                Alterar y recalcular la cadena
              </Button>
            </div>
            <AlertaError mensaje={errorDemo} />
            {alteracion && (
              <Alert className={`mt-4 ${claveAmbar}`}>
                <AlertTitle>Evento {alteracion.secuencia} alterado</AlertTitle>
                <AlertDescription className="text-amber-800 dark:text-amber-300">
                  {alteracion.detalle} Ahora pulsa “Verificar integridad” para
                  ver si el sistema lo detecta.
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      ) : (
        <p className="text-sm text-muted-foreground">
          La prueba de resistencia no está habilitada en este entorno.
        </p>
      )}

      <Dialog
        open={dialogo !== null}
        onOpenChange={(abierto) => {
          if (!abierto && !cargandoDemo) setDialogo(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialogo === "recalcular"
                ? "Alterar y recalcular la cadena"
                : "Alterar un evento"}
            </DialogTitle>
            <DialogDescription>
              {dialogo === "recalcular"
                ? "Cambiará quién aprobó un trámite directamente en la base y además recalculará todas las huellas de la cadena para ocultarlo. Es lo que haría alguien con acceso total al servidor."
                : "Cambiará quién aprobó un trámite directamente en la base, sin pasar por la aplicación. El cambio queda en la base hasta reiniciar el entorno."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={cargandoDemo}
              onClick={() => setDialogo(null)}
            >
              Cancelar
            </Button>
            <Button
              disabled={cargandoDemo}
              onClick={() => dialogo && alterar(dialogo)}
            >
              {cargandoDemo ? "Alterando…" : "Confirmar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 5. Conciliación */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Conciliación de títulos</CardTitle>
          <CardDescription>
            Cruza trámites, títulos, registros del SNIESE y bitácora para
            encontrar títulos que no siguieron el proceso.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div>
            <Button onClick={conciliar} disabled={cargandoConcil}>
              {cargandoConcil ? "Conciliando…" : "Conciliar"}
            </Button>
          </div>
          <AlertaError mensaje={errorConcil} />
          {concil && (
            <>
              {concil.diferencias.length === 0 ? (
                <Alert className={claveVerde}>
                  <AlertTitle>Sin diferencias</AlertTitle>
                </Alert>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Diferencia</TableHead>
                      <TableHead>Trámite</TableHead>
                      <TableHead>Título</TableHead>
                      <TableHead>Detalle</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {concil.diferencias.map((d, i) => (
                      <TableRow
                        key={`${d.tipo}-${d.tramiteId}-${d.numeroTitulo}-${i}`}
                      >
                        <TableCell className="font-medium">
                          {TIPO_DIFERENCIA[d.tipo] ?? d.tipo}
                        </TableCell>
                        <TableCell>
                          <span title={d.tramiteId ?? undefined}><Mono>{idCorto(d.tramiteId)}</Mono></span>
                        </TableCell>
                        <TableCell>{d.numeroTitulo ?? "—"}</TableCell>
                        <TableCell className="whitespace-normal">
                          {d.detalle}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
              <p className="text-sm text-muted-foreground">
                Revisados: {concil.totales.tramites} trámites,{" "}
                {concil.totales.titulos} títulos, {concil.totales.registros}{" "}
                registros del SNIESE y {concil.totales.eventos} eventos ·{" "}
                {fecha(concil.revisadoEn)}
              </p>
            </>
          )}
        </CardContent>
      </Card>

      {/* 6. Eventos */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Eventos</CardTitle>
          <CardDescription>
            Últimos 50 eventos de la bitácora, del más reciente al más antiguo.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form
            className="flex max-w-xl gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void cargarEventos(filtro);
            }}
          >
            <Input
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
              placeholder="Filtrar por id de trámite (opcional)"
              aria-label="Id de trámite"
            />
            <Button type="submit" disabled={cargandoEventos}>
              {cargandoEventos ? "Cargando…" : "Cargar"}
            </Button>
          </form>
          <AlertaError mensaje={errorEventos} />
          {eventos &&
            (eventos.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No hay eventos para mostrar.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>N.º</TableHead>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Actor</TableHead>
                    <TableHead>Resultado</TableHead>
                    <TableHead>Trámite</TableHead>
                    <TableHead>Huella</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {eventos.map((ev) => (
                    <TableRow key={ev.secuencia}>
                      <TableCell>{ev.secuencia}</TableCell>
                      <TableCell>{fecha(ev.creadoEn)}</TableCell>
                      <TableCell>{ev.tipo}</TableCell>
                      <TableCell>{ev.actorId ?? "sistema"}</TableCell>
                      <TableCell>
                        {ev.resultado === "ok" ? (
                          <Badge variant="secondary">ok</Badge>
                        ) : (
                          <Badge variant="destructive">{ev.resultado}</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <span title={ev.tramiteId ?? undefined}><Mono>{idCorto(ev.tramiteId)}</Mono></span>
                      </TableCell>
                      <TableCell>
                        <Mono>{corto(ev.hash)}</Mono>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ))}
        </CardContent>
      </Card>
    </main>
  );
}
