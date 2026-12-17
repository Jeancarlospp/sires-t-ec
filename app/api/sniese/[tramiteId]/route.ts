// GET /api/sniese/:tramiteId: envíos, respuestas y registro de un trámite (RF-18, RF-19). Con rastro (CTL-20).
import { conErrores } from "@/lib/contracts/errores";
import { esquemaId } from "@/lib/contracts/esquemas";
import { EVENTOS } from "@/lib/contracts/eventos";
import { origenDe } from "@/lib/contracts/http";
import { audit } from "@/lib/auditoria";
import { identidad } from "@/lib/identidad";
import { detalle } from "@/lib/sniese";
import { tramites } from "@/lib/tramites";

type Ctx = { params: Promise<{ tramiteId: string }> };

export const GET = conErrores(async (req: Request, ctx: Ctx) => {
  const sesion = await identidad.requireSession(req, ["registrar"]);
  const tramiteId = esquemaId.parse((await ctx.params).tramiteId);
  await tramites.get(tramiteId);
  const resultado = await detalle(tramiteId);
  await audit.emit({
    tramiteId, tipo: EVENTOS.EXPEDIENTE_CONSULTADO, actorId: sesion.usuarioId, resultado: "ok", origen: origenDe(req),
    datos: { vista: "sniese" },
  });
  return Response.json(resultado, { headers: { "Cache-Control": "private, no-store" } });
});
