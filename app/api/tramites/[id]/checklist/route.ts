// PUT /api/tramites/:id/checklist: lista de control; la cédula se valida aquí (RF-09, RF-10).
import { conErrores } from "@/lib/contracts/errores";
import { leerCuerpo, origenDe } from "@/lib/contracts/http";
import { identidad } from "@/lib/identidad";
import { guardarChecklist, tramites, verificarAcceso } from "@/lib/tramites";
import { esquemaChecklist } from "@/lib/tramites/esquemas";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = conErrores(async (req: Request, ctx: Ctx) => {
  const sesion = await identidad.requireSession(req, ["verificar"]);
  const { id } = await ctx.params;
  const tramite = await tramites.get(id);
  await verificarAcceso(sesion, tramite, origenDe(req), ["verificar"]);
  const cuerpo = await leerCuerpo(req, esquemaChecklist);
  return Response.json(
    await guardarChecklist(
      id,
      cuerpo.items,
      cuerpo.cedula,
      sesion.usuarioId,
      origenDe(req),
    ),
  );
});
