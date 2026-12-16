// POST /api/tramites/:id/documentos: documentos adicionales (RF-06).
import { conErrores, ErrorDominio } from "@/lib/contracts/errores";
import { leerCuerpo, origenDe } from "@/lib/contracts/http";
import { esActivo } from "@/lib/contracts/tramite";
import { identidad } from "@/lib/identidad";
import { agregarDocumentos, tramites, verificarAcceso } from "@/lib/tramites";
import { esquemaDocumentos } from "@/lib/tramites/esquemas";

type Ctx = { params: Promise<{ id: string }> };

export const POST = conErrores(async (req: Request, ctx: Ctx) => {
  const sesion = await identidad.requireSession(req);
  const { id } = await ctx.params;
  const tramite = await tramites.get(id);
  await verificarAcceso(sesion, tramite, origenDe(req), ["verificar"]);
  if (!esActivo(tramite.estado)) {
    throw new ErrorDominio("TRANSICION_INVALIDA", "El trámite ya está cerrado o finalizado");
  }
  const documentos = await leerCuerpo(req, esquemaDocumentos);
  return Response.json(
    await agregarDocumentos(id, documentos, sesion.usuarioId, origenDe(req)),
    { status: 201 },
  );
});
