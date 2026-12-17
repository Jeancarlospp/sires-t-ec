import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ErrorDominio } from "@/lib/contracts/errores";
import { exigirPersonal } from "@/lib/emision/acceso";
import { identidad } from "@/lib/identidad";
import { PanelEmision } from "./panel";

export default async function PaginaEmision({ searchParams }: PageProps<"/ente/emision">) {
  const cabeceras = await headers();
  const req = new Request("http://localhost/ente/emision", { headers: cabeceras });
  try {
    const sesion = await identidad.requireSession(req);
    exigirPersonal({ sesion, origen: "local" });
  } catch (error) {
    if (!(error instanceof ErrorDominio)) throw error;
    if (error.codigo === "NO_AUTENTICADO") redirect("/ente/ingresar");
    return <main className="mx-auto max-w-5xl px-4 py-8"><p role="alert">{error.message}</p></main>;
  }

  const { tramiteId } = await searchParams;
  return (
    <main className="mx-auto min-h-screen max-w-5xl space-y-6 px-4 py-8 sm:px-8">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Emisión, firma y entrega</h1>
      <PanelEmision tramiteInicial={typeof tramiteId === "string" ? tramiteId : ""} />
    </main>
  );
}
