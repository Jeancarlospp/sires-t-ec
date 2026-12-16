// Contrato congelado: utilidades HTTP para las rutas.
import type { ZodType } from "zod";
import { ErrorDominio } from "./errores";

/** Lee el cuerpo JSON y lo valida con Zod. JSON inválido: VALIDACION_INVALIDA. */
export async function leerCuerpo<T>(req: Request, esquema: ZodType<T>): Promise<T> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new ErrorDominio("VALIDACION_INVALIDA", "El cuerpo de la solicitud no es un JSON válido");
  }
  return esquema.parse(json);
}

/** Origen de la solicitud para la bitácora: primer valor de x-forwarded-for, x-real-ip o "local". */
export function origenDe(req: Request): string {
  const reenviado = req.headers.get("x-forwarded-for");
  if (reenviado) {
    const primero = reenviado.split(",")[0]?.trim();
    if (primero) return primero;
  }
  const real = req.headers.get("x-real-ip");
  if (real && real.trim()) return real.trim();
  return "local";
}
