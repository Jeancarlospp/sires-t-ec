// POST /api/notificaciones/leidas: marca como leídos los avisos de la persona que inició sesión.
// Ignora el cuerpo: solo afecta a los avisos propios (RF-02, RNF-06).
import { conErrores } from "@/lib/contracts/errores";
import { identidad } from "@/lib/identidad";
import { marcarLeidos } from "@/lib/notificaciones";

export const POST = conErrores(async (req: Request) => {
  const sesion = await identidad.requireSession(req);
  return Response.json({ marcados: await marcarLeidos(sesion.usuarioId) });
});
