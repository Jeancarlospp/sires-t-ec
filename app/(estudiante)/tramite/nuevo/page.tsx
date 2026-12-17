"use client";

// Nueva solicitud (RF-04 a RF-07). Los datos personales y académicos se muestran precargados y
// no se pueden editar: el servidor los vuelve a leer del sistema académico y solo acepta la
// carrera y los documentos (CTL-07).
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { DocumentoUpload } from "@/components/documento-upload";
import { ErrorAlert } from "@/components/error-alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useCarga } from "@/components/use-carga";
import { academicoApi, codigoDe, mensajeDe, tramitesApi } from "@/lib/api";
import { aDocumento, DOCUMENTOS_SOLICITUD } from "@/lib/api/archivos";

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div>
      <dt className="text-muted-foreground text-xs">{etiqueta}</dt>
      <dd className="text-sm font-medium">{valor}</dd>
    </div>
  );
}

export default function NuevaSolicitud() {
  const router = useRouter();
  const cargar = useCallback(() => academicoApi.misCarreras(), []);
  const { datos, error: errorCarga, cargando } = useCarga(cargar);

  const [carreraElegida, setCarreraId] = useState<string | null>(null);
  const [archivos, setArchivos] = useState<Record<string, File | null>>({});
  const [aceptaAviso, setAceptaAviso] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [enviando, setEnviando] = useState(false);

  const carreraId = carreraElegida ?? datos?.carreras[0]?.carreraId ?? null;
  const carrera = datos?.carreras.find((c) => c.carreraId === carreraId) ?? null;
  const faltanDocumentos = DOCUMENTOS_SOLICITUD.some((d) => d.obligatorio && !archivos[d.tipo]);
  const puedeEnviar = !!carrera && carrera.cumple && !faltanDocumentos && aceptaAviso && !enviando;

  async function enviar(ev: React.FormEvent) {
    ev.preventDefault();
    if (!carreraId) return;
    setEnviando(true);
    setError(null);
    try {
      const documentos = await Promise.all(
        DOCUMENTOS_SOLICITUD.flatMap((d) => {
          const archivo = archivos[d.tipo];
          return archivo ? [aDocumento(d.tipo, archivo)] : [];
        }),
      );
      const tramite = await tramitesApi.crear(carreraId, documentos);
      router.replace(`/tramite/${tramite.id}`);
    } catch (e) {
      setError(e);
      setEnviando(false);
    }
  }

  if (cargando) return <p className="text-muted-foreground text-sm">Cargando tus datos académicos…</p>;
  if (errorCarga || !datos) {
    return <ErrorAlert codigo={codigoDe(errorCarga)} mensaje={mensajeDe(errorCarga)} />;
  }

  const e = datos.estudiante;

  return (
    <form onSubmit={enviar} className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Solicitar mi título</h1>
        <p className="text-muted-foreground text-sm">Revisa tus datos, adjunta los documentos y envía.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>1. Tus datos</CardTitle>
          <CardDescription>
            Vienen del sistema académico y no se pueden editar aquí. Si algo está mal, repórtalo a
            Secretaría General antes de enviar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Dato etiqueta="Nombres" valor={e.nombres} />
            <Dato etiqueta="Apellidos" valor={e.apellidos} />
            <Dato etiqueta="Identificación" valor={e.cedula} />
            <Dato etiqueta="Correo institucional" valor={e.correo} />
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2. Carrera</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {datos.carreras.length === 0 ? (
            <p className="text-sm">No tienes carreras culminadas registradas.</p>
          ) : (
            datos.carreras.map((c) => (
              <label key={c.carreraId} className="flex items-start gap-3 rounded-lg border p-3 text-sm">
                <input
                  type="radio"
                  name="carrera"
                  className="mt-1"
                  checked={carreraId === c.carreraId}
                  onChange={() => setCarreraId(c.carreraId)}
                />
                <span>
                  <span className="font-medium">{c.nombre}</span>
                  <span className="text-muted-foreground block text-xs">{c.titulo}</span>
                </span>
              </label>
            ))
          )}
          {carrera && !carrera.cumple ? (
            <ErrorAlert
              codigo="REQUISITOS_INCUMPLIDOS"
              mensaje={`Pendiente: ${carrera.pendientes.join("; ") || "requisitos de graduación"}.`}
            />
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>3. Documentos</CardTitle>
          <CardDescription>Solo los verá el personal de Secretaría General. No subas documentos de otras personas.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {DOCUMENTOS_SOLICITUD.map((d) => (
            <DocumentoUpload
              key={d.tipo}
              etiqueta={d.etiqueta}
              obligatorio={d.obligatorio}
              archivo={archivos[d.tipo] ?? null}
              deshabilitado={enviando}
              onCambio={(archivo) => setArchivos((a) => ({ ...a, [d.tipo]: archivo }))}
            />
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>4. Aviso de privacidad</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>
            La universidad trata tus datos personales solo para tramitar, emitir, registrar en el SNIESE
            y entregar tu título, según la Ley Orgánica de Protección de Datos Personales. Tus documentos
            se guardan cifrados y solo los ve el personal autorizado; cada consulta queda registrada. Puedes
            ejercer tus derechos de acceso, rectificación y eliminación ante Secretaría General.
          </p>
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={aceptaAviso}
              onChange={(ev) => setAceptaAviso(ev.target.checked)}
            />
            <span>Leí el aviso de privacidad y confirmo que los documentos son míos y verdaderos.</span>
          </label>
        </CardContent>
      </Card>

      {error ? <ErrorAlert codigo={codigoDe(error)} mensaje={mensajeDe(error)} /> : null}

      <div className="flex justify-end">
        <Button type="submit" disabled={!puedeEnviar}>
          {enviando ? "Enviando…" : "Enviar solicitud"}
        </Button>
      </div>
    </form>
  );
}
