import Link from "next/link";
import { FormularioIngreso } from "@/components/formulario-ingreso";

export default function IngresarEstudiante() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-neutral-50 p-6">
      <FormularioIngreso ambito="estudiante" destino="/inicio" />
      <Link href="/" className="text-muted-foreground text-xs underline">
        Volver al inicio
      </Link>
    </main>
  );
}
