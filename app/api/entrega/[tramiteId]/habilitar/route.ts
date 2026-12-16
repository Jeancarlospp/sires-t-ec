import { conErrores } from "@/lib/contracts/errores";
import { esquemaId } from "@/lib/contracts/esquemas";
import { origenDe } from "@/lib/contracts/http";
import { CABECERAS_PRIVADAS } from "@/lib/emision/acceso";
import { entrega } from "@/lib/entrega";
import { identidad } from "@/lib/identidad";

export const POST = conErrores(async (req: Request, { params }: { params: Promise<{ tramiteId: string }> }) => {
  const sesion = await identidad.requireSession(req, ["registrar"]);
  const tramiteId = esquemaId.parse((await params).tramiteId);
  const resultado = await entrega.habilitar(tramiteId, { sesion, origen: origenDe(req) });
  return Response.json(resultado, { headers: CABECERAS_PRIVADAS });
});
