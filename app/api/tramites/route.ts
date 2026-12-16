// POST /api/tramites: solicitud del estudiante (CTL-07: identidad y notas del servidor).
// GET  /api/tramites: bandeja del Ente con permiso verificar (RF-08).
import { conErrores, ErrorDominio } from "@/lib/contracts/errores";
import { esquemaCarreraId, esquemaEstado } from "@/lib/contracts/esquemas";
import { leerCuerpo, origenDe } from "@/lib/contracts/http";
import type { EstadoTramite } from "@/lib/contracts/tramite";
import { identidad } from "@/lib/identidad";
import { crearSolicitud, listarBandeja } from "@/lib/tramites";
import { esquemaNuevoTramite } from "@/lib/tramites/esquemas";

export const POST = conErrores(async (req: Request) => {
  const sesion = await identidad.requireSession(req);
  if (sesion.rol !== "ESTUDIANTE") {
    throw new ErrorDominio("ACCESO_DENEGADO", "Solo un estudiante puede solicitar el título");
  }
  const cuerpo = await leerCuerpo(req, esquemaNuevoTramite);
  const tramite = await crearSolicitud({
    usuarioId: sesion.usuarioId,
    carreraId: cuerpo.carreraId,
    documentos: cuerpo.documentos,
    actorId: sesion.usuarioId,
    origen: origenDe(req),
  });
  return Response.json(tramite, { status: 201 });
});

export const GET = conErrores(async (req: Request) => {
  await identidad.requireSession(req, ["verificar"]);

  const params = new URL(req.url).searchParams;
  const filtro: { estado?: EstadoTramite; carreraId?: string; codigo?: string } = {};

  const estado = params.get("estado");
  if (estado) {
    const validado = esquemaEstado.safeParse(estado);
    if (!validado.success) {
      throw new ErrorDominio("VALIDACION_INVALIDA", "El estado indicado no es válido");
    }
    filtro.estado = validado.data;
  }
  const carreraId = params.get("carreraId");
  if (carreraId) {
    const validado = esquemaCarreraId.safeParse(carreraId);
    if (!validado.success) {
      throw new ErrorDominio("VALIDACION_INVALIDA", "La carrera indicada no es válida");
    }
    filtro.carreraId = validado.data;
  }
  const codigo = params.get("codigo");
  if (codigo && codigo.trim().length > 0) filtro.codigo = codigo.trim();

  return Response.json(await listarBandeja(filtro));
});
