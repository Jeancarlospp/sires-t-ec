import { conErrores, ErrorDominio } from "@/lib/contracts/errores";
import { esquemaId } from "@/lib/contracts/esquemas";
import { EVENTOS } from "@/lib/contracts/eventos";
import { origenDe } from "@/lib/contracts/http";
import { emision } from "@/lib/emision";
import { auditarLectura, CABECERAS_PRIVADAS, exigirPersonal } from "@/lib/emision/acceso";
import { entrega } from "@/lib/entrega";
import { identidad } from "@/lib/identidad";
import { tramites } from "@/lib/tramites";

type Contexto = { params: Promise<{ tramiteId: string }> };

export const GET = conErrores(async (req: Request, { params }: Contexto) => {
  const sesion = await identidad.requireSession(req);
  const actor = { sesion, origen: origenDe(req) };
  if (sesion.rol === "ENTE") exigirPersonal(actor);
  const tramiteId = esquemaId.parse((await params).tramiteId);
  const tramite = await tramites.get(tramiteId);
  const { codigo, estado } = tramite;
  if (sesion.rol === "ESTUDIANTE" && sesion.usuarioId !== tramite.usuarioId) {
    throw new ErrorDominio("ACCESO_DENEGADO", "Solo el estudiante titular puede acceder a la entrega");
  }
  const documentos = await emision.documentosDe(tramiteId);
  if (sesion.rol === "ESTUDIANTE") {
    const titulo = documentos.find((d) => d.tipo === "TITULO");
    if (!titulo) throw new ErrorDominio("RECURSO_NO_ENCONTRADO", "No hay un título disponible");
    await entrega.autorizarDescarga(tramite, titulo, actor);
    return Response.json({ tramiteId, codigo, estado, documentos: [titulo] }, { headers: CABECERAS_PRIVADAS });
  }
  await auditarLectura(actor, tramiteId, EVENTOS.EXPEDIENTE_CONSULTADO);
  return Response.json({ tramiteId, codigo, estado, documentos, permisos: sesion.permisos }, { headers: CABECERAS_PRIVADAS });
});

export const POST = conErrores(async (req: Request, { params }: Contexto) => {
  const sesion = await identidad.requireSession(req, ["emitir"]);
  const tramiteId = esquemaId.parse((await params).tramiteId);
  const documentos = await emision.generar(tramiteId, { sesion, origen: origenDe(req) });
  return Response.json({ documentos }, { headers: CABECERAS_PRIVADAS });
});
