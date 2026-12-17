import type { Metadata } from "next";
import { FormularioIngreso } from "@/components/formulario-ingreso";
import { PantallaIngreso } from "@/components/marca/pantalla-ingreso";

export const metadata: Metadata = { title: "Acceso institucional" };

export default function IngresarEnte() {
  return (
    <PantallaIngreso
      etiqueta="Secretaría General"
      titulo={<>Cada firma, <em className="text-laton">con nombre y huella</em>.</>}
      texto="Espacio de trabajo para verificación, emisión, registro y auditoría. Cada persona ve solo lo que su función le permite."
      puntos={[
        "Segundo factor obligatorio en cada ingreso",
        "Quien aprueba un trámite no puede firmarlo",
        "La sesión se cierra tras 15 minutos de inactividad",
      ]}
      alterno={{ texto: "¿Eres graduado?", enlace: "Portal del graduado", href: "/ingresar" }}
    >
      <FormularioIngreso ambito="ente" />
    </PantallaIngreso>
  );
}
