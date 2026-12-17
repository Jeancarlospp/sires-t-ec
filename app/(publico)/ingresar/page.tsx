import type { Metadata } from "next";
import { FormularioIngreso } from "@/components/formulario-ingreso";
import { PantallaIngreso } from "@/components/marca/pantalla-ingreso";

export const metadata: Metadata = { title: "Portal del graduado" };

export default function IngresarEstudiante() {
  return (
    <PantallaIngreso
      etiqueta="Portal del graduado"
      titulo={<>Tu título, <em className="text-laton">de principio a fin</em>.</>}
      texto="Solicita tu título, atiende observaciones y descárgalo firmado y registrado, sin filas ni papeles."
      puntos={[
        "Tus datos académicos llegan directamente del registro oficial",
        "Sigues cada etapa con fecha y responsable",
        "Descargas un documento verificable por cualquier empleador",
      ]}
      alterno={{ texto: "¿Personal de la universidad?", enlace: "Acceso institucional", href: "/ente/ingresar" }}
    >
      <FormularioIngreso ambito="estudiante" />
    </PantallaIngreso>
  );
}
