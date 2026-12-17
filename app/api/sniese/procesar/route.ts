// POST /api/sniese/procesar: reintenta los envíos en cola sin duplicar registros (RNF-20).
import { conErrores } from "@/lib/contracts/errores";
import { origenDe } from "@/lib/contracts/http";
import { identidad } from "@/lib/identidad";
import { procesarCola } from "@/lib/sniese";

export const POST = conErrores(async (req: Request) => {
  const sesion = await identidad.requireSession(req, ["registrar"]);
  return Response.json(await procesarCola(sesion.usuarioId, origenDe(req)));
});
