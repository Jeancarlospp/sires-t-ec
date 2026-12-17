// GET /api/academico/mis-carreras: datos precargados de la solicitud (RF-05).
// No recibe parámetros: cada estudiante solo puede ver sus propios datos (RF-02, RNF-06).
import { misCarreras } from "@/lib/academico";
import { conErrores, ErrorDominio } from "@/lib/contracts/errores";
import { identidad } from "@/lib/identidad";

export const GET = conErrores(async (req: Request) => {
  const sesion = await identidad.requireSession(req);
  if (sesion.rol !== "ESTUDIANTE") {
    throw new ErrorDominio("ACCESO_DENEGADO", "Solo un estudiante tiene carreras propias");
  }
  // Trae datos personales: ni el navegador ni un proxy deben guardar una copia.
  return Response.json(await misCarreras(sesion.usuarioId), {
    headers: { "Cache-Control": "private, no-store" },
  });
});
