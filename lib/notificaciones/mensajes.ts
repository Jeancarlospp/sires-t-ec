// Textos fijos de los avisos (CTL-24): solo el estado y un enlace a la aplicación. No reciben
// nombres, cédulas ni el texto de las observaciones, así que no pueden filtrarlos.
import type { EstadoTramite } from "@/lib/contracts/tramite";

interface Plantilla {
  /** Estado que comunica el aviso, si es uno solo. El frontend lo traduce a su etiqueta. */
  estado?: EstadoTramite;
  texto: string;
}

// Claves: los `tipo` que envían los demás módulos.
const PLANTILLAS = new Map<string, Plantilla>([
  ["tramite.enviado", { estado: "ENVIADA", texto: "Recibimos tu solicitud de título." }],
  ["tramite.observado", { estado: "OBSERVADA", texto: "Tu trámite tiene una observación que debes revisar." }],
  ["tramite.aprobado", { estado: "APROBADA", texto: "Tu solicitud fue aprobada." }],
  // Tras un reenvío el estado puede ser EN_VERIFICACION o ATENCION_PRESENCIAL: no se afirma ninguno.
  ["tramite.reenviado", { texto: "Recibimos tu respuesta a las observaciones. Revisa el estado de tu trámite." }],
  ["tramite.reanudar", { estado: "EN_VERIFICACION", texto: "Tu trámite volvió a verificación." }],
  ["tramite.cerrar", { estado: "CERRADA", texto: "Tu trámite fue cerrado." }],
  ["emision.titulo_emitido", { estado: "TITULO_EMITIDO", texto: "Tu título ya fue emitido. El siguiente paso es registrarlo en el SNIESE." }],
  ["sniese.registrado", { estado: "REGISTRADA", texto: "Tu título quedó registrado en el SNIESE." }],
  ["entrega.habilitada", { estado: "LISTA_PARA_ENTREGA", texto: "Tu título está disponible para descargar. Entra en tu expediente para confirmar la recepción." }],
]);

const TEXTO_GENERICO = "Tu trámite tiene una novedad.";

/** Tipo que recibe el frontend: "estado.<ESTADO>" cuando el aviso comunica un estado concreto. */
export function tipoParaPanel(tipo: string): string {
  const estado = PLANTILLAS.get(tipo)?.estado;
  return estado ? `estado.${estado}` : tipo;
}

export function mensajeCorreo(tipo: string, tramiteId: string, appUrl: string): { asunto: string; texto: string } {
  // El tipo nunca se copia en el correo: uno desconocido usa el texto genérico.
  const texto = PLANTILLAS.get(tipo)?.texto ?? TEXTO_GENERICO;
  const enlace = new URL(`/tramite/${encodeURIComponent(tramiteId)}`, appUrl).href;
  return {
    asunto: "SIRES-T EC: novedad en tu trámite",
    texto: [
      texto,
      "",
      `Consulta el detalle en la aplicación: ${enlace}`,
      "",
      "La universidad nunca te pedirá tu contraseña ni te enviará adjuntos por correo.",
    ].join("\n"),
  };
}
