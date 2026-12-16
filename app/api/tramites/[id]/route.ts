// GET /api/tramites/:id: expediente solo del titular o del Ente autorizado (RF-02).
import { conErrores } from "@/lib/contracts/errores";
import { origenDe } from "@/lib/contracts/http";
import { identidad } from "@/lib/identidad";
import {
  consultarExpediente,
  obtenerDetalle,
  tramites,
  verificarAcceso,
} from "@/lib/tramites";

type Ctx = { params: Promise<{ id: string }> };

export const GET = conErrores(async (req: Request, ctx: Ctx) => {
  const sesion = await identidad.requireSession(req);
  const { id } = await ctx.params;
  const tramite = await tramites.get(id);
  await verificarAcceso(sesion, tramite, origenDe(req), ["verificar"]);

  // CTL-20: el Ente deja constancia de cada consulta; el titular consulta lo suyo.
  const detalle =
    sesion.rol === "ENTE"
      ? await consultarExpediente(id, sesion.usuarioId, origenDe(req))
      : await obtenerDetalle(id);
  return Response.json(detalle);
});
