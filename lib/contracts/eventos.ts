// Contrato congelado: tipos de evento de la bitácora, con prefijo de módulo.
//
// Convención: todo cambio de estado de un trámite, incluida su creación, se registra con
// ESTADO_CAMBIADO y datos: { de, a }, con el actorId de quien lo hizo.
// Sin datos personales en `datos`: solo identificadores.

export const EVENTOS = {
  // identidad
  LOGIN: "identidad.login",
  LOGIN_FALLIDO: "identidad.login_fallido",
  OTP_FALLIDO: "identidad.otp_fallido",
  CUENTA_BLOQUEADA: "identidad.cuenta_bloqueada",
  ACCESO_DENEGADO: "identidad.acceso_denegado",
  REAUTENTICACION: "identidad.reautenticacion",
  LOGOUT: "identidad.logout",
  // tramite
  ESTADO_CAMBIADO: "tramite.estado_cambiado",
  TRANSICION_INVALIDA: "tramite.transicion_invalida",
  EXPEDIENTE_CONSULTADO: "tramite.expediente_consultado",
  DOCUMENTO_CARGADO: "tramite.documento_cargado",
  OBSERVACION_REGISTRADA: "tramite.observacion_registrada",
  // archivos
  ARCHIVO_RECHAZADO: "archivos.rechazado",
  ARCHIVO_DESCARGADO: "archivos.descargado",
  // emision
  DOCUMENTO_GENERADO: "emision.documento_generado",
  TITULO_FIRMADO: "emision.titulo_firmado",
  FIRMA_RECHAZADA: "emision.firma_rechazada",
  // sniese
  SNIESE_REMITIDO: "sniese.remitido",
  SNIESE_REGISTRADO: "sniese.registrado",
  SNIESE_OBSERVADO: "sniese.observado",
  // entrega
  ENTREGA_HABILITADA: "entrega.habilitada",
  ENTREGA_CONFIRMADA: "entrega.confirmada",
  // auditoria
  ANCLAJE: "auditoria.anclaje",
  ANCLAJE_NO_COINCIDE: "auditoria.anclaje_no_coincide",
  CADENA_ROTA: "auditoria.cadena_rota",
  CONCILIACION_DIFERENCIA: "auditoria.conciliacion_diferencia",
  DEMO_EJECUTADA: "auditoria.demo_ejecutada",
} as const;
export type TipoEvento = (typeof EVENTOS)[keyof typeof EVENTOS];
