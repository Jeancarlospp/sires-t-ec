// Contrato congelado: interfaces de los puertos entre módulos (plan 7.3).
// Un módulo usa a otro solo mediante estos puertos; nunca lee tablas ajenas.
import type { EstadoTramite } from "./tramite";
import type { Permiso, Rol } from "./permisos";
import type { TipoEvento } from "./eventos";

// ---------- Sesión e identidad (Alex) ----------
export interface Sesion {
  usuarioId: string;
  rol: Rol;
  permisos: Permiso[];
  mfa: boolean;
  reautenticadoEn: Date | null;
}

export interface PuertoIdentidad {
  requireSession(req: Request, permisos?: Permiso[]): Promise<Sesion>;
  reautenticacionVigente(s: Sesion): boolean;
}

// ---------- Auditoría (Kenned) ----------
export type ResultadoEvento = "ok" | "rechazado" | "error";

export interface EventoNuevo {
  tramiteId?: string | null;
  tipo: TipoEvento;
  actorId: string | null;
  resultado: ResultadoEvento;
  origen: string;
  datos?: Record<string, unknown>;
}

export interface Huella {
  secuencia: number;
  hash: string;
}

export interface PuertoAuditoria {
  emit(e: EventoNuevo): Promise<void>;
  huellaActual(): Promise<Huella | null>;
}

// ---------- Archivos (Kenned) ----------
export interface ArchivoNuevo {
  contenido: Buffer;
  nombre: string;
  mime: string;
  propietarioId: string;
}

export interface ArchivoGuardado {
  archivoId: string;
  sha256: string;
  nombre: string;
  mime: string;
  bytes: number;
}

export interface PuertoArchivos {
  guardar(a: ArchivoNuevo): Promise<ArchivoGuardado>;
  leer(archivoId: string): Promise<{ contenido: Buffer; nombre: string; mime: string }>;
}

// ---------- Cripto (Kenned) ----------
export interface PuertoCripto {
  cifrar(d: Buffer): Buffer;
  descifrar(d: Buffer): Buffer;
}

// ---------- Académico (Andrea) ----------
export interface Estudiante {
  estudianteId: string;
  usuarioId: string;
  cedula: string;
  nombres: string;
  apellidos: string;
  correo: string;
  carreras: string[];
}

export interface Requisitos {
  cumple: boolean;
  pendientes: string[];
}

export interface DatosActa {
  estudiante: {
    estudianteId: string;
    cedula: string;
    nombres: string;
    apellidos: string;
  };
  carrera: { carreraId: string; nombre: string };
  tituloOtorgado: string;
  fechaGrado: string; // ISO (YYYY-MM-DD)
  promedio: number;
}

export interface PuertoAcademico {
  estudiante(usuarioId: string): Promise<Estudiante>;
  requisitos(estudianteId: string, carreraId: string): Promise<Requisitos>;
  datosActa(estudianteId: string, carreraId: string): Promise<DatosActa>;
  carreras(): Promise<{ carreraId: string; nombre: string; titulo: string }[]>;
}

// ---------- Trámites (Pablo) ----------
export interface Tramite {
  id: string;
  codigo: string;
  usuarioId: string;
  estudianteId: string;
  carreraId: string;
  estado: EstadoTramite;
  intentos: number;
  aprobadoPor: string | null;
  creadoEn: string; // ISO
  actualizadoEn: string; // ISO
}

export interface NuevoTramite {
  usuarioId: string;
  carreraId: string;
  documentos: { tipo: string; archivoId: string }[];
}

/** Datos del expediente ya verificados, que usa la emisión (los lee del servidor, nunca del formulario). */
export interface DatosVerificados {
  tramiteId: string;
  estudianteId: string;
  carreraId: string;
  verificadoPor: string | null;
}

export interface TramiteConciliar {
  tramiteId: string;
  estado: EstadoTramite;
  aprobadoPor: string | null;
}

export interface PuertoTramites {
  crear(datos: NuevoTramite, actorId: string): Promise<Tramite>;
  get(id: string): Promise<Tramite>;
  setEstado(id: string, estado: EstadoTramite, actorId: string, motivo?: string): Promise<Tramite>;
  datosVerificados(id: string): Promise<DatosVerificados>;
  aprobadoPor(id: string): Promise<string | null>;
  listarParaConciliar(): Promise<TramiteConciliar[]>;
}

// ---------- Emisión (Solano) ----------
export interface DocumentoEmitido {
  id: string;
  tramiteId: string;
  tipo: "ACTA" | "TITULO";
  numero: string | null;
  sha256: string;
  firmado: boolean;
  firmadoPor: string | null;
}

export interface TituloConciliar {
  tramiteId: string;
  numeroTitulo: string;
  firmadoPor: string | null;
  entregado: boolean;
}

export interface PuertoEmision {
  documentosDe(tramiteId: string): Promise<DocumentoEmitido[]>;
  verificarIntegridad(
    documentoId: string,
  ): Promise<{ integro: boolean; sha256Esperado: string; sha256Actual: string }>;
  listarParaConciliar(): Promise<TituloConciliar[]>;
}

// ---------- SNIESE (Alex) ----------
export interface EstadoSniese {
  numeroRegistro: string | null;
  fechaRegistro: string | null;
  pendiente: boolean;
}

export interface HuellaRecibida {
  secuencia: number;
  hash: string;
  recibidaEn: string; // ISO
}

export interface RegistroConciliar {
  tramiteId: string;
  numeroRegistro: string | null;
}

export interface PuertoSniese {
  remitir(tramiteId: string, actorId: string): Promise<void>;
  estado(tramiteId: string): Promise<EstadoSniese>;
  huellasRecibidas(): Promise<HuellaRecibida[]>;
  listarParaConciliar(): Promise<RegistroConciliar[]>;
}

// ---------- Notificaciones (Andrea) ----------
export interface PuertoNotificaciones {
  enviar(n: { usuarioId: string; tipo: string; tramiteId: string }): Promise<void>;
}
