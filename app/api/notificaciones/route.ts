// GET /api/notificaciones: avisos de la persona que inició sesión (RF-26).
// No recibe parámetros: no hay forma de pedir los avisos de otra persona (RF-02, RNF-06).
import { conErrores } from "@/lib/contracts/errores";
import { identidad } from "@/lib/identidad";
import { listarAvisos } from "@/lib/notificaciones";

export const GET = conErrores(async (req: Request) => {
  const sesion = await identidad.requireSession(req);
  return Response.json(await listarAvisos(sesion.usuarioId), {
    headers: { "Cache-Control": "private, no-store" },
  });
});
