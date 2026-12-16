import { z } from "zod";
import { apiError, conErrores } from "@/lib/contracts/errores";
import { esquemaModoAlteracion } from "@/lib/contracts/esquemas";
import { leerCuerpo, origenDe } from "@/lib/contracts/http";
import { identidad } from "@/lib/identidad";
import { alterarDemo } from "@/lib/auditoria/servicio";

export const dynamic = "force-dynamic";

const esquemaCuerpo = z.object({ modo: esquemaModoAlteracion });

export const POST = conErrores(async (req) => {
  // AM-24: fuera de la demo la ruta no existe; no puede servir de puerta trasera.
  // Va ANTES de pedir la sesión para que no revele que existe.
  if (process.env.DEMO_MODE !== "true") {
    return apiError("RECURSO_NO_ENCONTRADO", "Recurso no encontrado");
  }
  const s = await identidad.requireSession(req, ["auditar"]);
  const { modo } = await leerCuerpo(req, esquemaCuerpo);
  return Response.json(await alterarDemo(modo, s.usuarioId, origenDe(req)));
});
