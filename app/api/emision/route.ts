import { conErrores } from "@/lib/contracts/errores";
import { EVENTOS } from "@/lib/contracts/eventos";
import { origenDe } from "@/lib/contracts/http";
import { auditarLectura, CABECERAS_PRIVADAS, exigirPersonal } from "@/lib/emision/acceso";
import { identidad } from "@/lib/identidad";
import { tramites } from "@/lib/tramites";

export const GET = conErrores(async (req: Request) => {
  const sesion = await identidad.requireSession(req);
  const actor = { sesion, origen: origenDe(req) };
  exigirPersonal(actor);
  const estados = new Set<string>();
  if (sesion.permisos.includes("emitir")) {
    estados.add("APROBADA");
    estados.add("TITULO_EMITIDO");
  }
  if (sesion.permisos.includes("registrar")) {
    estados.add("REGISTRADA");
    estados.add("LISTA_PARA_ENTREGA");
  }
  const disponibles = (await tramites.listarParaConciliar())
    .filter((t) => estados.has(t.estado)).slice(0, 50);
  const expedientes = [];
  for (const { tramiteId } of disponibles) {
    const { codigo, estado } = await tramites.get(tramiteId);
    await auditarLectura(actor, tramiteId, EVENTOS.EXPEDIENTE_CONSULTADO);
    expedientes.push({ tramiteId, codigo, estado });
  }
  return Response.json({ expedientes }, { headers: CABECERAS_PRIVADAS });
});
