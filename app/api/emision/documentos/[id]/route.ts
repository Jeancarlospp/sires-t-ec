import { conErrores } from "@/lib/contracts/errores";
import { esquemaId } from "@/lib/contracts/esquemas";
import { EVENTOS } from "@/lib/contracts/eventos";
import { emision } from "@/lib/emision";
import { auditarLectura, CABECERAS_PRIVADAS, comprobarAccesoDocumento } from "@/lib/emision/acceso";

export const GET = conErrores(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { actor, documento } = await comprobarAccesoDocumento(req, async () => esquemaId.parse((await params).id));
  const { contenido } = await emision.descargar(documento.id);
  await auditarLectura(actor, documento.tramiteId, EVENTOS.ARCHIVO_DESCARGADO, { documentoId: documento.id });
  return new Response(new Uint8Array(contenido), {
    headers: {
      ...CABECERAS_PRIVADAS,
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="' + documento.tipo + "-" + documento.id + '.pdf"',
      "X-Content-Type-Options": "nosniff",
    },
  });
});
