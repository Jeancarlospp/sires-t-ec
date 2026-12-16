import { conErrores } from "@/lib/contracts/errores";
import { esquemaId } from "@/lib/contracts/esquemas";
import { origenDe } from "@/lib/contracts/http";
import { emision } from "@/lib/emision";
import { CABECERAS_PRIVADAS } from "@/lib/emision/acceso";
import { identidad } from "@/lib/identidad";

export const POST = conErrores(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const sesion = await identidad.requireSession(req, ["emitir"]);
  const id = esquemaId.parse((await params).id);
  const resultado = await emision.firmar(id, { sesion, origen: origenDe(req) });
  return Response.json(resultado, { headers: CABECERAS_PRIVADAS });
});
