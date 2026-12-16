// POST /api/tramites/:id/tomar: el Ente se hace cargo de la revisión (RF-07).
import { conErrores } from "@/lib/contracts/errores";
import { origenDe } from "@/lib/contracts/http";
import { identidad } from "@/lib/identidad";
import { tomar, tramites, verificarAcceso } from "@/lib/tramites";

type Ctx = { params: Promise<{ id: string }> };

export const POST = conErrores(async (req: Request, ctx: Ctx) => {
  const sesion = await identidad.requireSession(req, ["verificar"]);
  const { id } = await ctx.params;
  const tramite = await tramites.get(id);
  await verificarAcceso(sesion, tramite, origenDe(req), ["verificar"]);
  return Response.json(await tomar(id, sesion.usuarioId, origenDe(req)));
});
