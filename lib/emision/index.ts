import { eq } from "drizzle-orm";
import { academico } from "@/lib/academico";
import { archivos } from "@/lib/archivos";
import { audit } from "@/lib/auditoria";
import { ErrorDominio } from "@/lib/contracts/errores";
import { EVENTOS } from "@/lib/contracts/eventos";
import { hoy } from "@/lib/contracts/fecha";
import type { DocumentoEmitido, PuertoEmision, Sesion, Tramite } from "@/lib/contracts/puertos";
import { db } from "@/lib/db";
import { identidad } from "@/lib/identidad";
import { notificaciones } from "@/lib/notificaciones";
import { tramites } from "@/lib/tramites";
import { documentosDemo, emisionEnMemoria } from "./demo";
import { cifradoDisponible, comprobarFirma, firmarHuella, huellaPdf } from "./firma";
import { crearPdf } from "./pdf";
import {
  bloquear, certificadoDe, documentoPorId, documentosVigentes, siguienteNumero, titulosVigentes,
  type Documento, type Transaccion,
} from "./repositorio";
import { documentosEmision, expedientesEmision, firmasEmision } from "./schema";

export interface ActorEmision {
  sesion: Sesion;
  origen: string;
}

function aDocumento(d: Documento): DocumentoEmitido {
  return {
    id: d.id, tramiteId: d.tramiteId, tipo: d.tipo, numero: d.tipo === "TITULO" ? d.numeroTitulo : null,
    sha256: d.sha256, firmado: !!d.jws, firmadoPor: d.firmadoPor,
  };
}

function exigirEmisor({ sesion }: ActorEmision) {
  if (sesion.rol !== "ENTE" || !sesion.permisos.includes("emitir")) {
    throw new ErrorDominio("ACCESO_DENEGADO", "La operación requiere el permiso de emisión");
  }
  if (!sesion.mfa) throw new ErrorDominio("MFA_REQUERIDO", "Se requiere la autenticación multifactor");
}

async function comprobar(d: Documento) {
  const archivo = await archivos.leer(d.archivoId).catch(() => null);
  const sha256Actual = archivo ? huellaPdf(archivo.contenido) : "";
  const pdfIntegro = archivo?.mime === "application/pdf" && sha256Actual === d.sha256;
  const firmaIntegra = !d.jws || (
    !!d.certificadoId && !!d.clavePublica && d.titularCertificado === d.firmadoPor &&
    await comprobarFirma(d.sha256, d.certificadoId, d.jws, d.clavePublica)
  );
  return { archivo, integro: pdfIntegro && firmaIntegra, sha256Esperado: d.sha256, sha256Actual };
}

function exigirAprobado(tramite: Tramite) {
  if (tramite.estado !== "APROBADA" || !tramite.aprobadoPor) {
    throw new ErrorDominio("TRANSICION_INVALIDA", "La emisión requiere un trámite aprobado");
  }
}

export async function guardarDocumentos(
  tx: Transaccion,
  tramite: Pick<Tramite, "id" | "codigo" | "usuarioId" | "estudianteId" | "carreraId">,
  numero: string,
  tipos: DocumentoEmitido["tipo"][],
) {
  const datos = await academico.datosActa(tramite.estudianteId, tramite.carreraId);
  await tx.insert(expedientesEmision).values({ tramiteId: tramite.id, numeroTitulo: numero });
  const guardados = [];
  for (const tipo of tipos) {
    const pdf = await crearPdf(tipo, datos, numero, tramite.codigo);
    const archivo = await archivos.guardar({
      contenido: pdf, nombre: tipo + "-" + numero + ".pdf", mime: "application/pdf", propietarioId: tramite.usuarioId,
    });
    const sha256 = huellaPdf(pdf);
    if (archivo.sha256 !== sha256) {
      throw new ErrorDominio("ERROR_INTERNO", "No se pudo comprobar el archivo almacenado");
    }
    const [documento] = await tx.insert(documentosEmision)
      .values({ tramiteId: tramite.id, tipo, archivoId: archivo.archivoId, sha256 }).returning();
    guardados.push(documento);
  }
  return guardados;
}

async function generar(tramiteId: string, actor: ActorEmision) {
  exigirEmisor(actor);
  await db.transaction(async (tx) => {
    await bloquear(tx, tramiteId);
    const tramite = await tramites.get(tramiteId);
    const existentes = await documentosVigentes(tramiteId, tx);
    if (existentes.length) return;
    exigirAprobado(tramite);
    const verificados = await tramites.datosVerificados(tramiteId);
    if (verificados.tramiteId !== tramite.id || verificados.verificadoPor !== tramite.aprobadoPor) {
      throw new ErrorDominio("TRANSICION_INVALIDA", "No se pudo confirmar la verificación del expediente");
    }
    if (!cifradoDisponible()) {
      throw new ErrorDominio("ERROR_INTERNO", "El almacenamiento cifrado aún no está disponible");
    }
    await bloquear(tx, "numeracion");
    const numero = await siguienteNumero(tx, hoy());
    const generados = await guardarDocumentos(tx, {
      ...tramite, estudianteId: verificados.estudianteId, carreraId: verificados.carreraId,
    }, numero, ["ACTA", "TITULO"]);
    for (const d of generados) {
      await audit.emit({
        tramiteId, tipo: EVENTOS.DOCUMENTO_GENERADO, actorId: actor.sesion.usuarioId,
        resultado: "ok", origen: actor.origen, datos: { documentoId: d.id },
      });
    }
  });
  return emision.documentosDe(tramiteId);
}

function exigirReautenticacion(sesion: Sesion) {
  const edadMs = Date.now() - (sesion.reautenticadoEn?.getTime() ?? Number.NaN);
  if (!identidad.reautenticacionVigente(sesion) || !(edadMs >= 0 && edadMs <= 300_000)) {
    throw new ErrorDominio("REAUTENTICACION_REQUERIDA", "Reautentíquese con OTP antes de firmar");
  }
}

async function firmar(documentoId: string, actor: ActorEmision) {
  exigirEmisor(actor);
  const { tramiteId } = await documentoPorId(documentoId);
  const actorId = actor.sesion.usuarioId;
  try {
    await db.transaction(async (tx) => {
      await bloquear(tx, tramiteId);
      exigirReautenticacion(actor.sesion);
      const tramite = await tramites.get(tramiteId);
      const aprobador = await tramites.aprobadoPor(tramiteId);
      if (aprobador === actorId) {
        throw new ErrorDominio("SEGREGACION_FUNCIONES_VIOLADA", "Quien aprobó el trámite no puede firmarlo");
      }
      const vigentes = await documentosVigentes(tramiteId, tx);
      const documento = vigentes.find((d) => d.id === documentoId);
      if (!documento || (documento.jws && documento.firmadoPor !== actorId)) {
        throw new ErrorDominio("DOCUMENTO_INMUTABLE", "El documento ya está firmado o dejó de estar vigente");
      }
      if (documento.jws) {
        if (!(await comprobar(documento)).integro) {
          throw new ErrorDominio("DOCUMENTO_INMUTABLE", "El documento firmado perdió su integridad");
        }
        return;
      }
      exigirAprobado(tramite);
      if (!aprobador || aprobador !== tramite.aprobadoPor) {
        throw new ErrorDominio("TRANSICION_INVALIDA", "No se pudo confirmar la aprobación del trámite");
      }
      const fecha = hoy();
      const certificado = await certificadoDe(tx, actorId);
      if (!certificado || certificado.revocado || fecha < certificado.vigenteDesde || fecha >= certificado.vigenteHasta) {
        throw new ErrorDominio("CERTIFICADO_INVALIDO", "El certificado de prueba no está vigente o fue revocado");
      }
      // La firma del título es el último evento de firma que consume la conciliación.
      if (documento.tipo === "TITULO") {
        const acta = vigentes.find((d) => d.tipo === "ACTA");
        if (!acta?.jws || !(await comprobar(acta)).integro) {
          throw new ErrorDominio("TRANSICION_INVALIDA", "El acta debe estar firmada e íntegra antes de firmar el título");
        }
      }
      if (!(await comprobar(documento)).integro) {
        throw new ErrorDominio("DOCUMENTO_INMUTABLE", "La huella del PDF no coincide con la registrada");
      }
      const jws = await firmarHuella(documento.sha256, certificado.id, certificado.clavePrivadaCifrada);
      if (!(await comprobarFirma(documento.sha256, certificado.id, jws, certificado.clavePublica))) {
        throw new ErrorDominio("CERTIFICADO_INVALIDO", "El certificado de prueba no pudo verificar la firma");
      }
      await tx.insert(firmasEmision).values({
        documentoId, certificadoId: certificado.id, firmadoPor: actorId, firmadoEn: fecha, jws,
      });
      await audit.emit({
        tramiteId, tipo: EVENTOS.TITULO_FIRMADO, actorId, resultado: "ok", origen: actor.origen,
        datos: { documentoId, certificadoId: certificado.id, tipo: documento.tipo },
      });
    });
  } catch (error) {
    if (error instanceof ErrorDominio) {
      await audit.emit({
        tramiteId, tipo: EVENTOS.FIRMA_RECHAZADA, actorId, resultado: "rechazado", origen: actor.origen,
        datos: { documentoId, motivo: error.codigo },
      });
    }
    throw error;
  }

  // Las firmas ya son durables. Un reintento puede completar la transición sin volver a firmar.
  const { estado, destinatarioId } = await db.transaction(async (tx) => {
    await bloquear(tx, tramiteId);
    const tramite = await tramites.get(tramiteId);
    const docs = await documentosVigentes(tramiteId, tx);
    if (tramite.estado !== "APROBADA" || docs.length !== 2 || !docs.every((d) => d.jws)) {
      return { estado: tramite.estado, destinatarioId: null };
    }
    for (const doc of docs) {
      if (!(await comprobar(doc)).integro) {
        throw new ErrorDominio("DOCUMENTO_INMUTABLE", "Un documento firmado perdió su integridad");
      }
    }
    const titulo = docs.find((d) => d.tipo === "TITULO");
    if (!titulo?.firmadoPor) {
      throw new ErrorDominio("TRANSICION_INVALIDA", "La firma del título no tiene un responsable válido");
    }
    const emitido = await tramites.setEstado(tramiteId, "TITULO_EMITIDO", titulo.firmadoPor);
    return { estado: emitido.estado, destinatarioId: emitido.usuarioId };
  });
  if (destinatarioId !== null) {
    await notificaciones.enviar({ usuarioId: destinatarioId, tipo: "emision.titulo_emitido", tramiteId });
  }
  return { documento: aDocumento(await documentoPorId(documentoId)), estado };
}

export const emision = {
  generar,
  firmar,

  async documentosDe(tramiteId: string) {
    if (emisionEnMemoria()) return documentosDemo(tramiteId);
    return (await documentosVigentes(tramiteId)).map(aDocumento);
  },

  async documento(id: string) {
    const demo = emisionEnMemoria() && documentosDemo().find((d) => d.id === id);
    return demo || aDocumento(await documentoPorId(id));
  },

  async descargar(id: string) {
    const { archivo, integro } = await comprobar(await documentoPorId(id));
    if (!archivo || !integro) {
      throw new ErrorDominio("DOCUMENTO_INMUTABLE", "El archivo no está disponible o perdió su integridad");
    }
    return archivo;
  },

  async verificarIntegridad(id: string) {
    const { integro, sha256Esperado, sha256Actual } = await comprobar(await documentoPorId(id));
    return { integro, sha256Esperado, sha256Actual };
  },

  async listarParaConciliar() {
    if (emisionEnMemoria()) {
      return documentosDemo().flatMap(({ tramiteId, numero, firmadoPor }) =>
        numero ? [{ tramiteId, numeroTitulo: numero, firmadoPor, entregado: false }] : []);
    }
    const [titulos, estados] = await Promise.all([titulosVigentes(), tramites.listarParaConciliar()]);
    const entregados = new Set(estados.filter((t) => t.estado === "ENTREGADA" || t.estado === "FINALIZADA")
      .map((t) => t.tramiteId));
    return titulos.map((t) => ({ ...t, entregado: entregados.has(t.tramiteId) }));
  },
} satisfies PuertoEmision & {
  generar: typeof generar;
  firmar: typeof firmar;
  documento(id: string): Promise<DocumentoEmitido>;
  descargar(id: string): ReturnType<typeof archivos.leer>;
};

export async function existeEmision(tx: Transaccion, tramiteId: string) {
  const [existente] = await tx.select({ tramiteId: expedientesEmision.tramiteId })
    .from(expedientesEmision).where(eq(expedientesEmision.tramiteId, tramiteId));
  return !!existente;
}
