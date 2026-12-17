"use client";

// Bandeja del Ente (RF-08): la lista viene de GET /api/tramites, ordenada por antigüedad.
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ESTADOS } from "@/lib/contracts/tramite";

interface FilaBandeja {
  id: string;
  codigo: string;
  estado: string;
  intentos: number;
  creadoEn: string;
  tomadoPor: string | null;
  observacionesPendientes: number;
  estudiante: { nombres: string; apellidos: string; carreraId: string };
}

export default function BandejaPage() {
  const [estado, setEstado] = useState("");
  const [codigo, setCodigo] = useState("");
  const [filas, setFilas] = useState<FilaBandeja[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    const params = new URLSearchParams();
    if (estado) params.set("estado", estado);
    if (codigo.trim()) params.set("codigo", codigo.trim());
    try {
      const res = await fetch(`/api/tramites?${params.toString()}`, {
        credentials: "same-origin",
      });
      if (!res.ok) {
        const cuerpo = (await res.json().catch(() => null)) as {
          error?: { mensaje?: string };
        } | null;
        setError(cuerpo?.error?.mensaje ?? `No se pudo cargar la bandeja (${res.status})`);
        setFilas([]);
        return;
      }
      setFilas((await res.json()) as FilaBandeja[]);
    } catch {
      setError("No se pudo conectar con el servidor");
    } finally {
      setCargando(false);
    }
  }, [estado, codigo]);

  // La carga inicial se suscribe a la API: el estado se actualiza en el callback
  // de la promesa, no de forma síncrona dentro del efecto.
  useEffect(() => {
    void Promise.resolve().then(() => cargar());
  }, [cargar]);

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Bandeja de solicitudes</h1>
          <p className="text-muted-foreground text-sm">
            Solicitudes ordenadas por antigüedad. Requiere el permiso <code>verificar</code>.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 text-xs">
            Estado
            <select
              className="border-input bg-background h-8 rounded-md border px-2 text-sm"
              value={estado}
              onChange={(e) => setEstado(e.target.value)}
            >
              <option value="">Todos</option>
              {ESTADOS.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs">
            Código
            <input
              className="border-input bg-background h-8 rounded-md border px-2 text-sm"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              placeholder="SIR-2026-"
            />
          </label>
          <Button variant="outline" onClick={() => void cargar()}>
            Filtrar
          </Button>
        </div>
      </header>

      {error ? (
        <Card className="border-destructive">
          <CardContent className="pt-6 text-sm text-destructive">{error}</CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Solicitudes recibidas ({filas.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {cargando ? (
            <p className="text-muted-foreground text-sm">Cargando…</p>
          ) : filas.length === 0 ? (
            <p className="text-muted-foreground text-sm">No hay trámites con estos filtros.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Código</TableHead>
                  <TableHead>Estudiante</TableHead>
                  <TableHead>Carrera</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Observaciones</TableHead>
                  <TableHead>Recibido</TableHead>
                  <TableHead>Tomado por</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filas.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell className="font-mono text-xs">{f.codigo}</TableCell>
                    <TableCell>
                      {f.estudiante.nombres} {f.estudiante.apellidos}
                    </TableCell>
                    <TableCell>{f.estudiante.carreraId}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{f.estado}</Badge>
                    </TableCell>
                    <TableCell>{f.observacionesPendientes}</TableCell>
                    <TableCell className="text-xs">
                      {new Date(f.creadoEn).toLocaleString("es-EC")}
                    </TableCell>
                    <TableCell className="text-xs">{f.tomadoPor ?? "—"}</TableCell>
                    <TableCell>
                      <Link
                        href={`/ente/tramites/${f.id}`}
                        className={buttonVariants({ variant: "link", size: "sm" })}
                      >
                        Abrir
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
