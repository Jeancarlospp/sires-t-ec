// STUB de Fase 0: datos fijos en memoria. Lo reemplaza Alex en su rama; la firma del puerto no cambia.
import { ErrorDominio } from "@/lib/contracts/errores";
import type { Permiso } from "@/lib/contracts/permisos";
import type { PuertoIdentidad, Sesion } from "@/lib/contracts/puertos";
import { CUENTAS_ENTE, ESTUDIANTES } from "@/lib/contracts/seed";

function usuarioDeLaSolicitud(req: Request): string {
  const cabecera = req.headers.get("x-demo-usuario");
  if (cabecera && cabecera.trim()) return cabecera.trim();
  const cookies = req.headers.get("cookie") ?? "";
  for (const par of cookies.split(";")) {
    const [nombre, ...valor] = par.trim().split("=");
    if (nombre === "sires_demo_usuario" && valor.length > 0) {
      const v = decodeURIComponent(valor.join("=")).trim();
      if (v) return v;
    }
  }
  return "est.ana";
}

function sesionDe(usuarioId: string): Sesion | null {
  const ente = CUENTAS_ENTE.find((c) => c.usuarioId === usuarioId);
  if (ente) {
    return { usuarioId, rol: "ENTE", permisos: [...ente.permisos], mfa: true, reautenticadoEn: new Date() };
  }
  const estudiante = ESTUDIANTES.find((e) => e.usuarioId === usuarioId);
  if (estudiante) {
    return { usuarioId, rol: "ESTUDIANTE", permisos: [], mfa: false, reautenticadoEn: null };
  }
  return null;
}

export const identidad: PuertoIdentidad = {
  async requireSession(req: Request, permisos?: Permiso[]): Promise<Sesion> {
    // El stub no debe servir de puerta trasera si llega a la demo: falla cerrado, CTL-06 (denegación por defecto) / AM-24.
    if (process.env.NODE_ENV === "production") {
      throw new ErrorDominio("NO_AUTENTICADO", "Se requiere iniciar sesión");
    }
    const sesion = sesionDe(usuarioDeLaSolicitud(req));
    if (!sesion) throw new ErrorDominio("NO_AUTENTICADO", "Se requiere iniciar sesión");
    if (permisos && permisos.some((p) => !sesion.permisos.includes(p))) {
      throw new ErrorDominio("ACCESO_DENEGADO", "No tienes permiso para esta acción");
    }
    return sesion;
  },
  reautenticacionVigente(): boolean {
    return true;
  },
};
