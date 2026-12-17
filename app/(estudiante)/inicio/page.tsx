"use client";

// Mis trámites (RF-25): estado actual y siguiente paso de cada solicitud del estudiante.
import Link from "next/link";
import { useCallback } from "react";
import { ErrorAlert } from "@/components/error-alert";
import { EstadoBadge, INFO_ESTADO } from "@/components/estado-badge";
import { useSesion } from "@/components/sesion";
import { fechaHora } from "@/components/timeline";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useCarga } from "@/components/use-carga";
import { codigoDe, mensajeDe, tramitesApi } from "@/lib/api";
import { esActivo } from "@/lib/contracts/tramite";

export default function MisTramites() {
  const yo = useSesion();
  const cargar = useCallback(() => tramitesApi.mis(), []);
  const { datos, error, cargando } = useCarga(cargar);
  const lista = datos ?? [];
  const hayActivo = lista.some((t) => esActivo(t.estado));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Hola, {yo.nombres ?? yo.usuarioId}</h1>
          <p className="text-muted-foreground text-sm">Aquí ves el estado de tus solicitudes de título.</p>
        </div>
        {!hayActivo && !cargando ? (
          <Link href="/tramite/nuevo" className={buttonVariants()}>
            Solicitar mi título
          </Link>
        ) : null}
      </div>

      {error ? <ErrorAlert codigo={codigoDe(error)} mensaje={mensajeDe(error)} /> : null}
      {cargando ? <p className="text-muted-foreground text-sm">Cargando tus trámites…</p> : null}

      {!cargando && !error && lista.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Aún no tienes trámites</CardTitle>
            <CardDescription>
              Si ya culminaste tu carrera, solicita tu título. Tus datos académicos se cargan solos.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : null}

      <div className="space-y-3">
        {lista.map((t) => (
          <Link key={t.id} href={`/tramite/${t.id}`} className="block">
            <Card className="transition-shadow hover:shadow-md">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="font-mono text-base">{t.codigo}</CardTitle>
                  <EstadoBadge estado={t.estado} />
                </div>
                <CardDescription>
                  Carrera {t.carreraId} · solicitado el {fechaHora(t.creadoEn)}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm">
                  <span className="font-medium">Siguiente paso: </span>
                  {INFO_ESTADO[t.estado]?.siguientePaso}
                </p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}
