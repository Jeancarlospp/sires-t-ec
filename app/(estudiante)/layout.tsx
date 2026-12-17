"use client";

import { Encabezado } from "@/components/encabezado";
import { Notificaciones } from "@/components/notificaciones";
import { RequiereSesion } from "@/components/sesion";

const ENLACES = [
  { href: "/inicio", etiqueta: "Mis trámites" },
  { href: "/tramite/nuevo", etiqueta: "Solicitar título" },
];

export default function LayoutEstudiante({ children }: { children: React.ReactNode }) {
  return (
    <RequiereSesion rol="ESTUDIANTE" ingreso="/ingresar">
      <div className="min-h-screen bg-neutral-50">
        <Encabezado inicio="/inicio" ingreso="/ingresar" enlaces={ENLACES} extra={<Notificaciones />} />
        <main className="mx-auto max-w-4xl space-y-6 p-6">{children}</main>
      </div>
    </RequiereSesion>
  );
}
