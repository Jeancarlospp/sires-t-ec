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
      <div className="espacio-trabajo min-h-screen bg-papel">
        <Encabezado inicio="/inicio" ingreso="/ingresar" enlaces={ENLACES} extra={<Notificaciones />} />
        <main className="mx-auto max-w-5xl space-y-6 px-6 py-10">{children}</main>
      </div>
    </RequiereSesion>
  );
}
