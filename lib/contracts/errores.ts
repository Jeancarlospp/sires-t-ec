// Contrato congelado: códigos de error y formato único de respuesta (plan 7.2).
import { ZodError } from "zod";

export const CODIGOS = {
  VALIDACION_INVALIDA: 400, IDENTIFICACION_INVALIDA: 400, ARCHIVO_RECHAZADO: 400,
  NO_AUTENTICADO: 401, CREDENCIALES_INVALIDAS: 401, OTP_INVALIDO: 401,
  ACCESO_DENEGADO: 403, MFA_REQUERIDO: 403, REAUTENTICACION_REQUERIDA: 403,
  RECURSO_NO_ENCONTRADO: 404,
  TRANSICION_INVALIDA: 409, REQUISITOS_INCUMPLIDOS: 409, TRAMITE_ACTIVO_EXISTENTE: 409,
  OBSERVACIONES_PENDIENTES: 409, INTENTOS_AGOTADOS: 409, CHECKLIST_INCOMPLETO: 409,
  CERTIFICADO_INVALIDO: 409, REGISTRO_SNIESE_REQUERIDO: 409,
  SEGREGACION_FUNCIONES_VIOLADA: 409, DOCUMENTO_INMUTABLE: 409,
  CUENTA_BLOQUEADA: 423, SNIESE_NO_DISPONIBLE: 503,
  ERROR_INTERNO: 500,
} as const;
export type CodigoError = keyof typeof CODIGOS;

export class ErrorDominio extends Error {
  codigo: CodigoError;

  constructor(codigo: CodigoError, mensaje: string) {
    super(mensaje);
    this.name = "ErrorDominio";
    this.codigo = codigo;
  }
}

export const apiError = (codigo: CodigoError, mensaje: string): Response =>
  Response.json({ error: { codigo, mensaje } }, { status: CODIGOS[codigo] });

/**
 * Envuelve un route handler y conserva sus argumentos extra (por ejemplo ctx con params como Promise).
 * ErrorDominio y ZodError se convierten en apiError; cualquier otro error es ERROR_INTERNO.
 * CTL-05: nunca se devuelve la pila ni el SQL; el detalle solo va al registro del servidor.
 */
export function conErrores<A extends unknown[]>(
  handler: (req: Request, ...resto: A) => Response | Promise<Response>,
): (req: Request, ...resto: A) => Promise<Response> {
  return async (req: Request, ...resto: A): Promise<Response> => {
    try {
      return await handler(req, ...resto);
    } catch (error) {
      if (error instanceof ErrorDominio) {
        return apiError(error.codigo, error.message);
      }
      if (error instanceof ZodError) {
        // Solo la ruta y el mensaje del primer issue; nunca el valor recibido.
        const primero = error.issues[0];
        const ruta = primero && primero.path.length > 0 ? primero.path.join(".") : "";
        const detalle = primero ? primero.message : "Datos inválidos";
        return apiError("VALIDACION_INVALIDA", ruta ? `${ruta}: ${detalle}` : detalle);
      }
      // Nunca el mensaje: puede traer datos personales (CTL-22). Solo nombre y SQLSTATE si existe.
      const nombre = error instanceof Error ? error.name : "ErrorDesconocido";
      const code = (error as { code?: unknown } | null)?.code;
      console.error(`[error-interno] ${nombre}${typeof code === "string" ? ` code=${code}` : ""}`);
      return apiError("ERROR_INTERNO", "Ocurrió un error inesperado");
    }
  };
}
