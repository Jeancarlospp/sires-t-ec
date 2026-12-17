import { eq, sql } from "drizzle-orm";
import { audit } from "@/lib/auditoria";
import { ErrorDominio } from "@/lib/contracts/errores";
import { EVENTOS } from "@/lib/contracts/eventos";
import { hoy } from "@/lib/contracts/fecha";
import type { DocumentoEmitido, Tramite } from "@/lib/contracts/puertos";
import { db } from "@/lib/db";
import { emision, type ActorEmision } from "@/lib/emision";
import { notificaciones } from "@/lib/notificaciones";
import { sniese } from "@/lib/sniese";
import { tramites } from "@/lib/tramites";
import { constanciasEntrega } from "./schema";

const ESTADOS_ENTREGA = new Set(["LISTA_PARA_ENTREGA", "ENTREGADA", "FINALIZADA"]);
type Transaccion = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function registroConfirmado(tramiteId: string) {
  const { numeroRegistro, fechaRegistro, pendiente } = await sniese.estado(tramiteId);
  if (pendiente || !numeroRegistro?.trim() || !fechaRegistro?.trim() || !Number.isFinite(Date.parse(fechaRegistro))) {
    throw new ErrorDominio("REGISTRO_SNIESE_REQUERIDO", "Se requiere un registro confirmado en el SNIESE");
  }
  return { numeroRegistro, fechaRegistro };
}

async function constanciaDe(tramiteId: string, conn: typeof db | Transaccion = db) {
  const [constancia] = await conn.select().from(constanciasEntrega).where(eq(constanciasEntrega.tramiteId, tramiteId));
  return constancia;
}

async function bloquearEntrega(tx: Transaccion, tramiteId: string) {
  const [resultado] = await tx.execute<{ obtenido: boolean }>(
    sql`SELECT pg_try_advisory_xact_lock(hashtextextended(${"entrega:" + tramiteId}, 0)) AS obtenido`,
  );
  if (!resultado.obtenido) {
    throw new ErrorDominio("TRANSICION_INVALIDA", "La entrega está en curso. Vuelva a intentarlo");
  }
}

function exigirTitular(tramite: Tramite, { sesion }: ActorEmision) {
  if (sesion.rol !== "ESTUDIANTE" || sesion.usuarioId !== tramite.usuarioId) {
    throw new ErrorDominio("ACCESO_DENEGADO", "Solo el estudiante titular puede acceder a la entrega");
  }
}

async function comprobarHabilitacion(tramite: Tramite, conn: typeof db | Transaccion = db) {
  const registro = await registroConfirmado(tramite.id);
  const constancia = await constanciaDe(tramite.id, conn);
  if (!ESTADOS_ENTREGA.has(tramite.estado) || !constancia ||
      registro.numeroRegistro !== constancia.numeroRegistro || registro.fechaRegistro !== constancia.fechaRegistro) {
    throw new ErrorDominio("ACCESO_DENEGADO", "La entrega del título todavía no está habilitada para el estudiante");
  }
  return constancia;
}

async function tituloIntegro(tramiteId: string) {
  const titulo = (await emision.documentosDe(tramiteId)).find((d) => d.tipo === "TITULO");
  if (!titulo?.firmado || !(await emision.verificarIntegridad(titulo.id)).integro) {
    throw new ErrorDominio("DOCUMENTO_INMUTABLE", "La entrega requiere un título vigente, firmado e íntegro");
  }
  return titulo;
}

export const entrega = {
  async habilitar(tramiteId: string, { sesion, origen }: ActorEmision) {
    if (sesion.rol !== "ENTE" || !sesion.permisos.includes("registrar")) {
      throw new ErrorDominio("ACCESO_DENEGADO", "La operación requiere el permiso de registro");
    }
    if (!sesion.mfa) throw new ErrorDominio("MFA_REQUERIDO", "Se requiere la autenticación multifactor");

    const { estado, documentoId, destinatarioId } = await db.transaction(async (tx) => {
      await bloquearEntrega(tx, tramiteId);
      const tramite = await tramites.get(tramiteId);
      const registro = await registroConfirmado(tramiteId);
      const titulo = await tituloIntegro(tramiteId);
      const previa = await constanciaDe(tramiteId, tx);
      if (previa && ESTADOS_ENTREGA.has(tramite.estado) && previa.documentoId === titulo.id &&
          previa.numeroRegistro === registro.numeroRegistro && previa.fechaRegistro === registro.fechaRegistro) {
        return { estado: tramite.estado, documentoId: titulo.id, destinatarioId: null };
      }
      if (previa || (tramite.estado !== "REGISTRADA" && tramite.estado !== "LISTA_PARA_ENTREGA")) {
        throw new ErrorDominio("TRANSICION_INVALIDA", "El trámite no admite habilitar esta entrega");
      }

      await tx.insert(constanciasEntrega).values({
        tramiteId, documentoId: titulo.id, ...registro, habilitadaPor: sesion.usuarioId, habilitadaEn: hoy(),
      });
      if (tramite.estado === "REGISTRADA") {
        await tramites.setEstado(tramiteId, "LISTA_PARA_ENTREGA", sesion.usuarioId);
      }
      await audit.emit({
        tramiteId, tipo: EVENTOS.ENTREGA_HABILITADA, actorId: sesion.usuarioId, resultado: "ok", origen,
        datos: { documentoId: titulo.id, numeroRegistro: registro.numeroRegistro },
      });
      return { estado: "LISTA_PARA_ENTREGA", documentoId: titulo.id, destinatarioId: tramite.usuarioId };
    });
    if (destinatarioId !== null) {
      await notificaciones.enviar({ usuarioId: destinatarioId, tipo: "entrega.habilitada", tramiteId });
    }
    return { estado, documentoId };
  },

  async confirmar(tramiteId: string, actor: ActorEmision) {
    return db.transaction(async (tx) => {
      await bloquearEntrega(tx, tramiteId);
      const tramite = await tramites.get(tramiteId);
      exigirTitular(tramite, actor);
      const constancia = await comprobarHabilitacion(tramite, tx);
      const titulo = await tituloIntegro(tramiteId);
      if (constancia.documentoId !== titulo.id) {
        throw new ErrorDominio("TRANSICION_INVALIDA", "La constancia corresponde a otro documento");
      }
      if (tramite.estado === "FINALIZADA" && constancia.confirmadaEn) {
        return { estado: tramite.estado, documentoId: titulo.id };
      }
      if (tramite.estado === "LISTA_PARA_ENTREGA") {
        await tramites.setEstado(tramiteId, "ENTREGADA", actor.sesion.usuarioId);
      }
      if (tramite.estado !== "FINALIZADA") {
        await tramites.setEstado(tramiteId, "FINALIZADA", actor.sesion.usuarioId);
      }
      await tx.update(constanciasEntrega).set({
        confirmadaPor: actor.sesion.usuarioId, confirmadaEn: hoy(),
      }).where(eq(constanciasEntrega.tramiteId, tramiteId));
      await audit.emit({
        tramiteId, tipo: EVENTOS.ENTREGA_CONFIRMADA, actorId: actor.sesion.usuarioId, resultado: "ok", origen: actor.origen,
        datos: { documentoId: titulo.id },
      });
      return { estado: "FINALIZADA", documentoId: titulo.id };
    });
  },

  async autorizarDescarga(tramite: Tramite, documento: DocumentoEmitido, actor: ActorEmision) {
    exigirTitular(tramite, actor);
    if (documento.tipo !== "TITULO" || !documento.firmado) {
      throw new ErrorDominio("ACCESO_DENEGADO", "El estudiante solo puede acceder a su título firmado");
    }
    const constancia = await comprobarHabilitacion(tramite);
    if (constancia.documentoId !== documento.id) {
      throw new ErrorDominio("ACCESO_DENEGADO", "El documento no está habilitado para entrega");
    }
  },
};
