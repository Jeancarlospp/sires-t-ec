// POST /api/tramites/:id/resolver-atencion: reanudar o cerrar con motivo (RF-36).
import { conErrores } from "@/lib/contracts/errores";
import { leerCuerpo, origenDe } from "@/lib/contracts/http";
import { identidad } from "@/lib/identidad";
import { resolverAtencion, tramites, verificarAcceso } from "@/lib/tramites";
import { esquemaResolverAtencion } from "@/lib/tramites/esquemas";

type Ctx = { params: Promise<{ id: string }> };

export const POST = conErrores(async (req: Request, ctx: Ctx) => {
  const sesion = await identidad.requireSession(req, ["verificar"]);
  const { id } = await ctx.params;
  const tramite = await tramites.get(id);
  await verificarAcceso(sesion, tramite, origenDe(req), ["verificar"]);
  const cuerpo = await leerCuerpo(req, esquemaResolverAtencion);
  return Response.json(
    await resolverAtencion(
      id,
      cuerpo.accion,
      cuerpo.motivo,
      sesion.usuarioId,
      origenDe(req),
    ),
  );
});
