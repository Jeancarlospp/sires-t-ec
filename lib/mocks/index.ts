// Mocks del frontend: responden solo mientras la ruta real no existe (ver conRespaldo en
// lib/api/cliente.ts) y solo con NEXT_PUBLIC_USE_MOCKS=true. En cuanto el módulo de su dueño
// llega a main, la ruta real responde y estos mocks dejan de usarse sin cambiar ninguna página.
//
// La sesión simulada usa la cookie sires_demo_usuario que acepta el stub de identidad en
// `pnpm dev`. En Docker (NODE_ENV=production) el stub la ignora y falla cerrado (CTL-06), así que
// este mock no abre ninguna puerta en la demo. Solo datos ficticios del seed (regla 13).
import { ErrorApi } from "@/lib/api/cliente";
import type {
  DocumentoEmitido,
  MisCarreras,
  Notificacion,
  RespuestaLogin,
  Tramite,
  Yo,
} from "@/lib/api/tipos";
import {
  CARRERAS,
  CONTRASENA_DEMO,
  CUENTAS_ENTE,
  ESTUDIANTES,
  OTP_DEMO,
} from "@/lib/contracts/seed";

const COOKIE = "sires_demo_usuario";
const PENDIENTE_OTP = "sires_mock_otp";

function leerCookie(): string | null {
  if (typeof document === "undefined") return null;
  for (const par of document.cookie.split(";")) {
    const [nombre, ...valor] = par.trim().split("=");
    if (nombre === COOKIE && valor.length > 0) return decodeURIComponent(valor.join("="));
  }
  return null;
}

function fijarCookie(usuarioId: string | null): void {
  document.cookie = usuarioId
    ? `${COOKIE}=${encodeURIComponent(usuarioId)}; path=/; SameSite=Lax`
    : `${COOKIE}=; path=/; SameSite=Lax; Max-Age=0`;
}

/** Mismo mensaje si el usuario no existe o la contraseña es incorrecta (CTL-05). */
const credencialesInvalidas = () =>
  new ErrorApi("CREDENCIALES_INVALIDAS", "Usuario o contraseña incorrectos", 401);

function usuarioDe(identificador: string): string | null {
  const id = identificador.trim();
  const estudiante = ESTUDIANTES.find((e) => e.cedula === id || e.usuarioId === id);
  if (estudiante) return estudiante.usuarioId;
  return CUENTAS_ENTE.find((c) => c.usuarioId === id)?.usuarioId ?? null;
}

export const mocks = {
  login(identificador: string, contrasena: string, ambito: "estudiante" | "ente"): RespuestaLogin {
    const usuarioId = usuarioDe(identificador);
    if (!usuarioId || contrasena !== CONTRASENA_DEMO) throw credencialesInvalidas();
    const esEnte = CUENTAS_ENTE.some((c) => c.usuarioId === usuarioId);
    if (esEnte !== (ambito === "ente")) throw credencialesInvalidas();
    if (esEnte) {
      sessionStorage.setItem(PENDIENTE_OTP, usuarioId);
      return { mfaRequerido: true };
    }
    fijarCookie(usuarioId);
    return { mfaRequerido: false };
  },

  otp(codigo: string): void {
    const usuarioId = sessionStorage.getItem(PENDIENTE_OTP);
    if (!usuarioId) throw new ErrorApi("NO_AUTENTICADO", "Inicia sesión otra vez", 401);
    if (codigo !== OTP_DEMO) throw new ErrorApi("OTP_INVALIDO", "El código no es válido", 401);
    sessionStorage.removeItem(PENDIENTE_OTP);
    fijarCookie(usuarioId);
  },

  me(): Yo {
    const usuarioId = leerCookie();
    const ente = CUENTAS_ENTE.find((c) => c.usuarioId === usuarioId);
    if (ente) {
      return { usuarioId: ente.usuarioId, rol: "ENTE", permisos: [...ente.permisos], mfa: true, nombres: ente.nombres };
    }
    const estudiante = ESTUDIANTES.find((e) => e.usuarioId === usuarioId);
    if (estudiante) {
      return { usuarioId: estudiante.usuarioId, rol: "ESTUDIANTE", permisos: [], mfa: false, nombres: estudiante.nombres };
    }
    throw new ErrorApi("NO_AUTENTICADO", "Se requiere iniciar sesión", 401);
  },

  logout(): void {
    fijarCookie(null);
    sessionStorage.removeItem(PENDIENTE_OTP);
  },

  misCarreras(): MisCarreras {
    const { usuarioId } = mocks.me();
    const e = ESTUDIANTES.find((x) => x.usuarioId === usuarioId);
    if (!e) throw new ErrorApi("ACCESO_DENEGADO", "Solo un estudiante tiene carreras", 403);
    const carrera = CARRERAS.find((c) => c.carreraId === e.carreraId);
    return {
      estudiante: {
        estudianteId: e.estudianteId,
        cedula: e.cedula,
        nombres: e.nombres,
        apellidos: e.apellidos,
        correo: e.correo,
      },
      carreras: carrera
        ? [{ ...carrera, cumple: e.pendientes.length === 0, pendientes: [...e.pendientes] }]
        : [],
    };
  },

  /** Un aviso por trámite con su estado actual, mientras no exista el módulo de notificaciones. */
  notificaciones(tramites: Tramite[]): Notificacion[] {
    return tramites.map((t) => ({
      id: `${t.id}-${t.estado}`,
      tipo: `estado.${t.estado}`,
      tramiteId: t.id,
      creadaEn: t.actualizadoEn,
      leida: false,
    }));
  },

  /** Sin módulo de emisión no hay documentos emitidos. */
  documentosEmitidos(): DocumentoEmitido[] {
    return [];
  },
};
