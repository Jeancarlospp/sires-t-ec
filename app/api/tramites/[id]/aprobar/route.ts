// POST /api/tramites/:id/aprobar: exige checklist completo y observaciones respondidas (RF-10).
import { conErrores } from "@/lib/contracts/errores";
import { origenDe } from "@/lib/contracts/http";
import { identidad } from "@/lib/identidad";
import { aprobar, tramites, verificarAcceso } from "@/lib/tramites";

type Ctx = { params: Promise<{ id: string }> };

export const POST = conErrores(async (req: Request, ctx: Ctx) => {
  const sesion = await identidad.requireSession(req, ["verificar"]);
  const { id } = await ctx.params;
  const tramite = await tramites.get(id);
  await verificarAcceso(sesion, tramite, origenDe(req), ["verificar"]);
  return Response.json(await aprobar(id, sesion.usuarioId, origenDe(req)));
});
