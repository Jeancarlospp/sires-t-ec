// Regla 9: la página no importa módulos que llegan a lib/db. La sesión la exige el layout del
// Ente (redirige al ingreso), y cada ruta de /api/emision y /api/entrega vuelve a comprobar el
// permiso emitir o registrar y el MFA en el servidor (CTL-03, CTL-06); el panel muestra ese error.
import { PanelEmision } from "./panel";

export default async function PaginaEmision({ searchParams }: PageProps<"/ente/emision">) {
  const { tramiteId } = await searchParams;
  return (
    <main className="mx-auto min-h-screen max-w-5xl space-y-6 px-4 py-8 sm:px-8">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Emisión, firma y entrega</h1>
      <PanelEmision tramiteInicial={typeof tramiteId === "string" ? tramiteId : ""} />
    </main>
  );
}
