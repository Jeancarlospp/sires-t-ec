// POST /api/tramites/:id/observaciones: inconsistencia por documento o requisito (RF-11).
import { conErrores } from "@/lib/contracts/errores";
import { leerCuerpo, origenDe } from "@/lib/contracts/http";
import { identidad } from "@/lib/identidad";
import { registrarObservacion, tramites, verificarAcceso } from "@/lib/tramites";
import { esquemaObservacion } from "@/lib/tramites/esquemas";

type Ctx = { params: Promise<{ id: string }> };

export const POST = conErrores(async (req: Request, ctx: Ctx) => {
  const sesion = await identidad.requireSession(req, ["verificar"]);
  const { id } = await ctx.params;
  const tramite = await tramites.get(id);
  await verificarAcceso(sesion, tramite, origenDe(req), ["verificar"]);
  const cuerpo = await leerCuerpo(req, esquemaObservacion);
  return Response.json(
    await registrarObservacion(id, cuerpo, sesion.usuarioId, origenDe(req)),
  );
});
