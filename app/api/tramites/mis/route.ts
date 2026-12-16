// GET /api/tramites/mis: los trámites del estudiante autenticado (RF-25).
import { conErrores, ErrorDominio } from "@/lib/contracts/errores";
import { identidad } from "@/lib/identidad";
import { listarMis } from "@/lib/tramites";

export const GET = conErrores(async (req: Request) => {
  const sesion = await identidad.requireSession(req);
  if (sesion.rol !== "ESTUDIANTE") {
    throw new ErrorDominio("ACCESO_DENEGADO", "Solo un estudiante tiene trámites propios");
  }
  return Response.json(await listarMis(sesion.usuarioId));
});
