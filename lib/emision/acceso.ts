import { audit } from "@/lib/auditoria";
import { ErrorDominio } from "@/lib/contracts/errores";
import { EVENTOS } from "@/lib/contracts/eventos";
import { origenDe } from "@/lib/contracts/http";
import { identidad } from "@/lib/identidad";
import { entrega } from "@/lib/entrega";
import { tramites } from "@/lib/tramites";
import { emision, type ActorEmision } from "./index";

export const CABECERAS_PRIVADAS = { "Cache-Control": "private, no-store" };

export function exigirPersonal(actor: ActorEmision) {
  const { sesion } = actor;
  if (sesion.rol !== "ENTE" || !sesion.permisos.some((p) => p === "emitir" || p === "registrar")) {
    throw new ErrorDominio("ACCESO_DENEGADO", "Se requiere permiso de emisión o registro");
  }
  if (!sesion.mfa) throw new ErrorDominio("MFA_REQUERIDO", "Se requiere la autenticación multifactor");
}

export async function comprobarAccesoDocumento(req: Request, obtenerId: () => Promise<string>) {
  const sesion = await identidad.requireSession(req);
  const actor = { sesion, origen: origenDe(req) };
  if (sesion.rol === "ENTE") exigirPersonal(actor);
  const documento = await emision.documento(await obtenerId());
  if (sesion.rol === "ESTUDIANTE") {
    await entrega.autorizarDescarga(await tramites.get(documento.tramiteId), documento, actor);
  }
  return { actor, documento };
}

export async function auditarLectura(
  actor: ActorEmision,
  tramiteId: string,
  tipo: typeof EVENTOS.EXPEDIENTE_CONSULTADO | typeof EVENTOS.ARCHIVO_DESCARGADO,
  datos?: { documentoId: string },
) {
  if (actor.sesion.rol !== "ENTE") return;
  await audit.emit({
    tramiteId, tipo, actorId: actor.sesion.usuarioId, origen: actor.origen, resultado: "ok", datos,
  });
}
