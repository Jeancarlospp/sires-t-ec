import { desc, eq, getTableColumns, sql } from "drizzle-orm";
import { ErrorDominio } from "@/lib/contracts/errores";
import { db } from "@/lib/db";
import {
  certificadosFirma, correlativoTitulos, documentosEmision, expedientesEmision, firmasEmision,
} from "./schema";

export type Transaccion = Parameters<Parameters<typeof db.transaction>[0]>[0];

const seleccion = {
  ...getTableColumns(documentosEmision),
  numeroTitulo: expedientesEmision.numeroTitulo,
  firmadoPor: firmasEmision.firmadoPor,
  certificadoId: firmasEmision.certificadoId,
  jws: firmasEmision.jws,
  clavePublica: certificadosFirma.clavePublica,
  titularCertificado: certificadosFirma.usuarioId,
};

function documentos(conn: typeof db | Transaccion) {
  return conn.select(seleccion).from(documentosEmision)
    .innerJoin(expedientesEmision, eq(expedientesEmision.tramiteId, documentosEmision.tramiteId))
    .leftJoin(firmasEmision, eq(firmasEmision.documentoId, documentosEmision.id))
    .leftJoin(certificadosFirma, eq(certificadosFirma.id, firmasEmision.certificadoId));
}

export type Documento = Awaited<ReturnType<typeof documentos>>[number];

export async function documentoPorId(id: string, conn: typeof db | Transaccion = db) {
  const [fila] = await documentos(conn).where(eq(documentosEmision.id, id));
  if (!fila) throw new ErrorDominio("RECURSO_NO_ENCONTRADO", "Documento no encontrado");
  return fila;
}

export async function documentosVigentes(tramiteId: string, conn: typeof db | Transaccion = db) {
  const filas = await documentos(conn).where(eq(documentosEmision.tramiteId, tramiteId))
    .orderBy(documentosEmision.tipo, desc(documentosEmision.version));
  return filas.filter((fila, i) => i === 0 || fila.tipo !== filas[i - 1].tipo);
}

export function titulosVigentes() {
  return db.selectDistinctOn([documentosEmision.tramiteId], {
    tramiteId: documentosEmision.tramiteId,
    numeroTitulo: expedientesEmision.numeroTitulo,
    firmadoPor: firmasEmision.firmadoPor,
  }).from(documentosEmision)
    .innerJoin(expedientesEmision, eq(expedientesEmision.tramiteId, documentosEmision.tramiteId))
    .leftJoin(firmasEmision, eq(firmasEmision.documentoId, documentosEmision.id))
    .where(eq(documentosEmision.tipo, "TITULO"))
    .orderBy(documentosEmision.tramiteId, desc(documentosEmision.version));
}

export async function bloquear(tx: Transaccion, clave: string) {
  const [resultado] = await tx.execute<{ obtenido: boolean }>(
    sql`SELECT pg_try_advisory_xact_lock(hashtextextended(${"emision:" + clave}, 0)) AS obtenido`,
  );
  if (!resultado.obtenido) {
    throw new ErrorDominio("TRANSICION_INVALIDA", "La operación está en curso. Vuelva a intentarlo");
  }
}

export async function siguienteNumero(tx: Transaccion, fecha: Date) {
  const [contador] = await tx.insert(correlativoTitulos).values({ serie: "TIT", ultimo: 1 })
    .onConflictDoUpdate({
      target: correlativoTitulos.serie,
      set: { ultimo: sql`${correlativoTitulos.ultimo} + 1` },
    }).returning();
  const anio = new Intl.DateTimeFormat("es-EC", { timeZone: "America/Guayaquil", year: "numeric" }).format(fecha);
  return "TIT-" + anio + "-" + String(contador.ultimo).padStart(6, "0");
}

export async function certificadoDe(tx: Transaccion, usuarioId: string) {
  const [certificado] = await tx.select().from(certificadosFirma)
    .where(eq(certificadosFirma.usuarioId, usuarioId))
    .for("share");
  return certificado;
}
