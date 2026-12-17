// API del frontend: una función por endpoint del plan (sección 7.4).
// Las rutas de otros módulos que aún no llegan a main responden con su mock (lib/mocks).
import { mocks } from "@/lib/mocks";
import {
  conRespaldo,
  descargar,
  enviarJson,
  ErrorApi,
  pedir,
  RUTA_NO_DISPONIBLE,
  USAR_MOCKS,
} from "./cliente";
import type {
  ConsultaSniese,
  DetalleSniese,
  DocumentoEmitido,
  ModoSimulador,
  PanelSniese,
  ResultadoRemision,
  DocumentoEntrada,
  MisCarreras,
  Notificacion,
  RespuestaLogin,
  Tramite,
  TramiteDetalle,
  Yo,
} from "./tipos";

export * from "./cliente";
export type * from "./tipos";

const id = (valor: string) => encodeURIComponent(valor);

// ---------- Identidad ----------
export const auth = {
  /**
   * El estudiante ingresa con su cédula y el Ente con su usuario. El servidor responde lo
   * mismo si no existe o si la contraseña es incorrecta (CTL-05).
   */
  login(identificador: string, contrasena: string): Promise<RespuestaLogin> {
    return enviarJson<RespuestaLogin>("/api/auth/login", { usuario: identificador, contrasena });
  },
  /** Segundo factor del Ente: el código llega al correo institucional (CTL-03). */
  otp(codigo: string): Promise<RespuestaLogin> {
    return enviarJson<RespuestaLogin>("/api/auth/otp", { otp: codigo });
  },
  reenviarOtp(): Promise<unknown> {
    return enviarJson<unknown>("/api/auth/otp", {});
  },
  /** Antes de firmar: sin código pide uno nuevo; con código confirma la identidad (CTL-15). */
  pedirCodigoReautenticacion(): Promise<unknown> {
    return enviarJson<unknown>("/api/auth/reautenticar", {});
  },
  reautenticar(codigo: string): Promise<unknown> {
    return enviarJson<unknown>("/api/auth/reautenticar", { otp: codigo });
  },
  me(): Promise<Yo> {
    return pedir<Yo>("/api/auth/me");
  },
  async logout(): Promise<void> {
    await enviarJson<void>("/api/auth/logout", {});
  },
};

// ---------- Trámites (Pablo, ya en main) ----------
export const tramitesApi = {
  mis: () => pedir<Tramite[]>("/api/tramites/mis"),
  detalle: (tramiteId: string) => pedir<TramiteDetalle>(`/api/tramites/${id(tramiteId)}`),
  crear: (carreraId: string, documentos: DocumentoEntrada[]) =>
    enviarJson<Tramite>("/api/tramites", { carreraId, documentos }),
  agregarDocumentos: (tramiteId: string, documentos: DocumentoEntrada[]) =>
    enviarJson<unknown>(`/api/tramites/${id(tramiteId)}/documentos`, documentos),
  reenviar: (
    tramiteId: string,
    respuestas: { observacionId: string; respuesta: string; documento?: DocumentoEntrada }[],
  ) => enviarJson<TramiteDetalle>(`/api/tramites/${id(tramiteId)}/reenviar`, { respuestas }),
};

// ---------- Académico y notificaciones (Andrea) ----------
export const academicoApi = {
  misCarreras: () =>
    conRespaldo(
      () => pedir<MisCarreras>("/api/academico/mis-carreras"),
      async () => mocks.misCarreras((await auth.me()).usuarioId),
    ),
};

export const notificacionesApi = {
  async listar(): Promise<Notificacion[]> {
    try {
      return await pedir<Notificacion[]>("/api/notificaciones");
    } catch (e) {
      if (!(USAR_MOCKS && e instanceof ErrorApi && e.codigo === RUTA_NO_DISPONIBLE)) throw e;
      return mocks.notificaciones(await tramitesApi.mis());
    }
  },
};

// ---------- Emisión y entrega (Solano) ----------
export const emisionApi = {
  /** El estudiante solo ve su título, y solo cuando la entrega está habilitada. */
  documentos: (tramiteId: string) =>
    conRespaldo(
      async () =>
        (await pedir<{ documentos: DocumentoEmitido[] }>(`/api/emision/${id(tramiteId)}`)).documentos,
      () => mocks.documentosEmitidos(),
    ),
  descargar: (documentoId: string) =>
    descargar(`/api/emision/documentos/${id(documentoId)}`, `titulo-${documentoId}.pdf`),
  confirmarEntrega: (tramiteId: string) =>
    enviarJson<unknown>(`/api/entrega/${id(tramiteId)}/confirmar`, {}),
};

// ---------- SNIESE ----------
export const snieseApi = {
  panel: () => pedir<PanelSniese>("/api/sniese"),
  detalle: (tramiteId: string) => pedir<DetalleSniese>(`/api/sniese/${id(tramiteId)}`),
  remitir: (tramiteId: string) => enviarJson<ResultadoRemision>("/api/sniese/remitir", { tramiteId }),
  procesar: () => enviarJson<{ procesados: number; registrados: number; observados: number; pendientes: number }>("/api/sniese/procesar", {}),
  modo: (modo: ModoSimulador, motivo?: string) => enviarJson<{ modo: ModoSimulador }>("/api/sniese/simulador", { modo, motivo }),
  /** Verificación pública por huella: no exige sesión y no recibe el archivo, solo su SHA-256. */
  consulta: (sha256: string) => pedir<ConsultaSniese>(`/api/sniese/consulta?sha256=${id(sha256)}`),
};
