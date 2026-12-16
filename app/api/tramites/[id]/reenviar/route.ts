// POST /api/tramites/:id/reenviar: subsanación del titular (RF-12, RF-35).
import { conErrores, ErrorDominio } from "@/lib/contracts/errores";
import { leerCuerpo, origenDe } from "@/lib/contracts/http";
import { identidad } from "@/lib/identidad";
import { reenviar, tramites, verificarAcceso } from "@/lib/tramites";
import { esquemaReenviar } from "@/lib/tramites/esquemas";

type Ctx = { params: Promise<{ id: string }> };

export const POST = conErrores(async (req: Request, ctx: Ctx) => {
  const sesion = await identidad.requireSession(req);
  if (sesion.rol !== "ESTUDIANTE") {
    throw new ErrorDominio("ACCESO_DENEGADO", "Solo el titular puede subsanar su trámite");
  }
  const { id } = await ctx.params;
  const tramite = await tramites.get(id);
  await verificarAcceso(sesion, tramite, origenDe(req));
  const cuerpo = await leerCuerpo(req, esquemaReenviar);
  return Response.json(
    await reenviar(id, cuerpo.respuestas, sesion.usuarioId, origenDe(req)),
  );
});
