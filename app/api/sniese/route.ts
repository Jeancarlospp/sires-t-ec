// GET /api/sniese: panel del Ente con permiso registrar (expedientes, cola y modo del simulador).
import { conErrores } from "@/lib/contracts/errores";
import { identidad } from "@/lib/identidad";
import { panel } from "@/lib/sniese";

export const GET = conErrores(async (req: Request) => {
  await identidad.requireSession(req, ["registrar"]);
  return Response.json(await panel(), { headers: { "Cache-Control": "private, no-store" } });
});
