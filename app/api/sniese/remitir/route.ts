// POST /api/sniese/remitir: remite el título al SNIESE con la huella de la bitácora (RF-18, CTL-19).
import { conErrores } from "@/lib/contracts/errores";
import { leerCuerpo, origenDe } from "@/lib/contracts/http";
import { identidad } from "@/lib/identidad";
import { remitirTitulo } from "@/lib/sniese";
import { esquemaRemitir } from "@/lib/sniese/esquemas";

export const POST = conErrores(async (req: Request) => {
  const sesion = await identidad.requireSession(req, ["registrar"]);
  const { tramiteId } = await leerCuerpo(req, esquemaRemitir);
  return Response.json(await remitirTitulo(tramiteId, sesion.usuarioId, origenDe(req)));
});
