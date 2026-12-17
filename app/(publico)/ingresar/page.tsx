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
        "Tus datos académicos ya vienen cargados",
        "Sigues cada etapa con su fecha",
        "Descargas tu título y lo compartes con quien lo necesite",
      ]}
      alterno={{ texto: "¿Trabajas en la universidad?", enlace: "Personal universitario", href: "/ente/ingresar" }}
    >
      <FormularioIngreso ambito="estudiante" />
    </PantallaIngreso>
  );
}
