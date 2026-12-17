import type { Metadata } from "next";
import { FormularioIngreso } from "@/components/formulario-ingreso";
import { PantallaIngreso } from "@/components/marca/pantalla-ingreso";

export const metadata: Metadata = { title: "Personal universitario" };

export default function IngresarEnte() {
  return (
    <PantallaIngreso
      etiqueta="Personal universitario"
      titulo={<>Todos los títulos, <em className="text-laton">en un solo lugar</em>.</>}
      texto="Revisa solicitudes, firma documentos, registra en el SNIESE y habilita entregas desde un mismo espacio de trabajo."
      puntos={[
        "Bandeja ordenada por antigüedad de cada solicitud",
        "Actas y títulos generados automáticamente",
        "Seguimiento del registro hasta la entrega",
      ]}
      alterno={{ texto: "¿Eres graduado?", enlace: "Portal del graduado", href: "/ingresar" }}
    >
      <FormularioIngreso ambito="ente" />
    </PantallaIngreso>
  );
}
