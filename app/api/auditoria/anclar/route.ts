import { conErrores } from "@/lib/contracts/errores";
import { origenDe } from "@/lib/contracts/http";
import { identidad } from "@/lib/identidad";
import { anclar } from "@/lib/auditoria/servicio";

export const dynamic = "force-dynamic";

export const POST = conErrores(async (req) => {
  const s = await identidad.requireSession(req, ["auditar"]);
  return Response.json(await anclar(s.usuarioId, origenDe(req)));
});
