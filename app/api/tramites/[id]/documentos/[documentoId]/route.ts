// GET /api/tramites/:id/documentos/:documentoId: descarga del Ente, con rastro (CTL-20).
import { conErrores } from "@/lib/contracts/errores";
import { origenDe } from "@/lib/contracts/http";
import { identidad } from "@/lib/identidad";
import { descargarDocumento, tramites, verificarAcceso } from "@/lib/tramites";

type Ctx = { params: Promise<{ id: string; documentoId: string }> };

export const GET = conErrores(async (req: Request, ctx: Ctx) => {
  const sesion = await identidad.requireSession(req, ["verificar"]);
  const { id, documentoId } = await ctx.params;
  const tramite = await tramites.get(id);
  await verificarAcceso(sesion, tramite, origenDe(req), ["verificar"]);

  const archivo = await descargarDocumento(
    id,
    documentoId,
    sesion.usuarioId,
    origenDe(req),
  );
  return new Response(new Uint8Array(archivo.contenido), {
    headers: {
      "Content-Type": archivo.mime,
      "Content-Disposition": `attachment; filename="${archivo.nombre.replace(/["\r\n]/g, "_")}"`,
      "Cache-Control": "no-store",
    },
  });
});
