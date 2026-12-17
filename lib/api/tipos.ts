// Tipos que ve el frontend. Los del trámite son solo de tipo (se borran al compilar): las páginas
// no importan código de los módulos ni de lib/db (regla 9).
import type { Permiso, Rol } from "@/lib/contracts/permisos";
import type { EstadoTramite } from "@/lib/contracts/tramite";
import type { Tramite } from "@/lib/contracts/puertos";
import type { TramiteDetalle } from "@/lib/tramites";

export type { EstadoTramite, Permiso, Rol, Tramite, TramiteDetalle };

/** Respuesta de GET /api/auth/me (Alex). */
export interface Yo {
  usuarioId: string;
  rol: Rol;
  permisos: Permiso[];
  mfa: boolean;
  nombres?: string;
}

/** Respuesta de POST /api/auth/login (Alex). El Ente siempre pasa además el OTP (CTL-03). */
export interface RespuestaLogin {
  mfaRequerido: boolean;
}

/** Respuesta de GET /api/academico/mis-carreras (Andrea). Datos precargados (RF-05, CTL-07). */
export interface MisCarreras {
  estudiante: {
    estudianteId: string;
    cedula: string;
    nombres: string;
    apellidos: string;
    correo: string;
  };
  carreras: {
    carreraId: string;
    nombre: string;
    titulo: string;
    cumple: boolean;
    pendientes: string[];
  }[];
}

/** Elemento de GET /api/notificaciones (Andrea). Solo identificadores y el tipo de aviso. */
export interface Notificacion {
  id: string;
  tipo: string;
  tramiteId: string;
  creadaEn: string;
  leida: boolean;
}

/** Documento emitido visible para el estudiante (Solano). */
export interface DocumentoEmitido {
  id: string;
  tramiteId: string;
  tipo: "ACTA" | "TITULO";
  numero: string | null;
  sha256: string;
  firmado: boolean;
}

/** Documento que el formulario envía en JSON (lib/tramites/esquemas.ts). */
export interface DocumentoEntrada {
  tipo: string;
  nombre: string;
  mime: string;
  contenidoBase64: string;
}

// ---------- SNIESE ----------
export type ModoSimulador = "registrar" | "observar" | "caido";

export interface EnvioResumen {
  estado: "PENDIENTE" | "REGISTRADO" | "OBSERVADO";
  intentos: number;
  actualizadoEn: string;
  respuesta: { motivo?: string; numeroRegistro?: string; simulado?: boolean } | null;
}

export interface PanelSniese {
  modo: ModoSimulador;
  motivo: string | null;
  enCola: number;
  expedientes: {
    tramiteId: string;
    codigo: string;
    estado: string;
    ultimoEnvio: EnvioResumen | null;
    registro: { numeroRegistro: string; fechaRegistro: string } | null;
  }[];
}

export interface DetalleSniese {
  tramiteId: string;
  registro: { numeroRegistro: string; fechaRegistro: string } | null;
  envios: (EnvioResumen & { id: string; remitidoPor: string; creadoEn: string })[];
}

export interface ResultadoRemision {
  envioId: string;
  estado: "PENDIENTE" | "REGISTRADO" | "OBSERVADO";
  numeroRegistro: string | null;
}

export type ConsultaSniese =
  | { registrado: false }
  | {
      registrado: true;
      numeroRegistro: string;
      fechaRegistro: string;
      numeroTitulo: string;
      titular: string;
      tituloOtorgado: string;
      carrera: string;
      institucion: string;
      fechaGrado: string;
    };
