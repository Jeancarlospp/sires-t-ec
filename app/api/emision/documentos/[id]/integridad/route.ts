import { conErrores } from "@/lib/contracts/errores";
import { esquemaId } from "@/lib/contracts/esquemas";
import { EVENTOS } from "@/lib/contracts/eventos";
import { emision } from "@/lib/emision";
import { auditarLectura, CABECERAS_PRIVADAS, comprobarAccesoDocumento } from "@/lib/emision/acceso";

export const GET = conErrores(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { actor, documento } = await comprobarAccesoDocumento(req, async () => esquemaId.parse((await params).id));
  const resultado = await emision.verificarIntegridad(documento.id);
  await auditarLectura(actor, documento.tramiteId, EVENTOS.EXPEDIENTE_CONSULTADO, { documentoId: documento.id });
  return Response.json(resultado, { headers: CABECERAS_PRIVADAS });
});
