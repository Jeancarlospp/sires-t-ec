import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

const TITULOS: Record<string, string> = {
  NO_AUTENTICADO: "Tu sesión terminó",
  CREDENCIALES_INVALIDAS: "No pudimos iniciar tu sesión",
  OTP_INVALIDO: "Código incorrecto",
  CUENTA_BLOQUEADA: "Cuenta bloqueada temporalmente",
  ACCESO_DENEGADO: "No tienes acceso",
  MFA_REQUERIDO: "Falta el código que enviamos a tu correo",
  RECURSO_NO_ENCONTRADO: "No encontrado",
  REQUISITOS_INCUMPLIDOS: "Aún no cumples los requisitos",
  TRAMITE_ACTIVO_EXISTENTE: "Ya tienes un trámite en curso",
  OBSERVACIONES_PENDIENTES: "Faltan observaciones por responder",
  INTENTOS_AGOTADOS: "Intentos agotados",
  ARCHIVO_RECHAZADO: "Archivo rechazado",
  VALIDACION_INVALIDA: "Revisa los datos",
  SIN_CONEXION: "Sin conexión",
  RUTA_NO_DISPONIBLE: "Función no disponible",
};

/** Muestra un error de la API: título según el código y el mensaje del servidor (nunca la pila). */
export function ErrorAlert({ codigo, mensaje }: { codigo?: string | null; mensaje: string }) {
  return (
    <Alert variant="destructive" role="alert">
      <AlertTitle>{(codigo && TITULOS[codigo]) ?? "Algo salió mal"}</AlertTitle>
      <AlertDescription>{mensaje}</AlertDescription>
    </Alert>
  );
}
