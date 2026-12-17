"use client";

// Inicio del Ente: accesos según los permisos de la cuenta.
import Link from "next/link";
import { menuPara } from "@/components/menu-ente";
import { useSesion } from "@/components/sesion";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function InicioEnte() {
  const yo = useSesion();
  const accesos = menuPara(yo.permisos);

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Hola, {yo.nombres ?? yo.usuarioId}</h1>
        <p className="text-muted-foreground text-sm">
          Permisos de tu cuenta: {yo.permisos.join(", ") || "ninguno"}. Cada acción queda registrada a tu nombre.
        </p>
      </div>
      {accesos.length === 0 ? (
        <p className="text-sm">Tu cuenta no tiene permisos asignados. Contacta al administrador.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {accesos.map((a) => (
            <Link key={a.href} href={a.href}>
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardHeader>
                  <CardTitle>{a.etiqueta}</CardTitle>
                  <CardDescription>{a.descripcion}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
