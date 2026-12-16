import { z } from "zod";
import { conErrores } from "@/lib/contracts/errores";
import { esquemaId } from "@/lib/contracts/esquemas";
import { identidad } from "@/lib/identidad";
import { listar } from "@/lib/auditoria/servicio";

export const dynamic = "force-dynamic";

const esquemaConsulta = z.object({
  tramiteId: esquemaId.optional(),
  limite: z.coerce.number().int().min(1).max(1000).optional(),
});

export const GET = conErrores(async (req) => {
  await identidad.requireSession(req, ["auditar"]);
  const { searchParams } = new URL(req.url);
  const { tramiteId, limite } = esquemaConsulta.parse({
    tramiteId: searchParams.get("tramiteId") ?? undefined,
    limite: searchParams.get("limite") ?? undefined,
  });
  const eventos = await listar(tramiteId, limite);
  return Response.json({ eventos });
});
