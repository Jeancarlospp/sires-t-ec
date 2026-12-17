// POST /api/sniese/simulador: cambia la respuesta del SNIESE simulado (RF-37).
// CTL-18: solo existe con DEMO_MODE=true, exige el permiso registrar y queda en la bitácora.
import { apiError, conErrores } from "@/lib/contracts/errores";
import { EVENTOS } from "@/lib/contracts/eventos";
import { leerCuerpo, origenDe } from "@/lib/contracts/http";
import { audit } from "@/lib/auditoria";
import { identidad } from "@/lib/identidad";
import { cambiarModo } from "@/lib/sniese";
import { esquemaSimulador } from "@/lib/sniese/esquemas";

export const POST = conErrores(async (req: Request) => {
  if (process.env.DEMO_MODE !== "true") return apiError("RECURSO_NO_ENCONTRADO", "Recurso no encontrado");
  const sesion = await identidad.requireSession(req, ["registrar"]);
  const { modo, motivo } = await leerCuerpo(req, esquemaSimulador);
  const resultado = await cambiarModo(modo, motivo ?? null);
  await audit.emit({
    tipo: EVENTOS.DEMO_EJECUTADA, actorId: sesion.usuarioId, resultado: "ok", origen: origenDe(req),
    datos: { accion: "sniese.modo", modo },
  });
  return Response.json(resultado);
});
