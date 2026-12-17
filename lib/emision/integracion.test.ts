import { strict as assert } from "node:assert";
import { test } from "node:test";
import { eq } from "drizzle-orm";
import { PDFDocument } from "pdf-lib";
import { GET as conciliar } from "@/app/api/auditoria/conciliacion/route";
import { GET as detalle, POST as generar } from "@/app/api/emision/[tramiteId]/route";
import { GET as descargar } from "@/app/api/emision/documentos/[id]/route";
import { POST as firmar } from "@/app/api/emision/documentos/[id]/firmar/route";
import { GET as integridad } from "@/app/api/emision/documentos/[id]/integridad/route";
import { POST as confirmar } from "@/app/api/entrega/[tramiteId]/confirmar/route";
import { POST as habilitar } from "@/app/api/entrega/[tramiteId]/habilitar/route";
import { GET as listarAvisos } from "@/app/api/notificaciones/route";
import type { Notificacion } from "@/lib/api/tipos";
import { archivos } from "@/lib/archivos";
import { audit } from "@/lib/auditoria";
import { ErrorDominio } from "@/lib/contracts/errores";
import type { DocumentoEmitido, Sesion } from "@/lib/contracts/puertos";
import { ESTUDIANTES, TRAMITES_INICIALES } from "@/lib/contracts/seed";
import { cripto } from "@/lib/cripto";
import { db, sql } from "@/lib/db";
import { identidad } from "@/lib/identidad";
import { sniese } from "@/lib/sniese";
import { tramites } from "@/lib/tramites";
import { emision } from "./index";
import { huellaPdf } from "./firma";
import { certificadosFirma, documentosEmision, firmasEmision } from "./schema";

const CASO = "emisión, firma y entrega con archivos cifrados, PostgreSQL y auditoría";

test(CASO, {
  skip: process.env.SIRES_EMISION_PRUEBA_BD !== "1" && "Requiere base de prueba sembrada y la rama de seguridad integrada",
}, async (t) => {
  assert.ok(process.env.DATABASE_URL, "Use una base de prueba separada");
  t.after(() => sql.end());

  const reciente = () => new Date(Date.now() - 1000);
  const sesiones: Record<string, Sesion> = {
    firma: { usuarioId: "firmante1", rol: "ENTE", permisos: ["emitir"], mfa: true, reautenticadoEn: reciente() },
    vencido: { usuarioId: "firmante2", rol: "ENTE", permisos: ["emitir"], mfa: true, reautenticadoEn: reciente() },
    mixto: { usuarioId: "ente.mixto", rol: "ENTE", permisos: ["emitir", "verificar"], mfa: true, reautenticadoEn: reciente() },
    sinOtp: { usuarioId: "firmante1", rol: "ENTE", permisos: ["emitir"], mfa: false, reautenticadoEn: null },
    otpVencido: { usuarioId: "firmante1", rol: "ENTE", permisos: ["emitir"], mfa: true, reautenticadoEn: new Date(Date.now() - 301_000) },
    registro: { usuarioId: "registro1", rol: "ENTE", permisos: ["registrar"], mfa: true, reautenticadoEn: reciente() },
    auditor: { usuarioId: "auditor1", rol: "ENTE", permisos: ["auditar"], mfa: true, reautenticadoEn: reciente() },
    ana: { usuarioId: "est.ana", rol: "ESTUDIANTE", permisos: [], mfa: false, reautenticadoEn: null },
    carla: { usuarioId: "est.carla", rol: "ESTUDIANTE", permisos: [], mfa: false, reautenticadoEn: null },
  };
  t.mock.method(identidad, "requireSession", async (req: Request, permisos: string[] = []) => {
    const sesion = sesiones[req.headers.get("x-actor-prueba") ?? ""];
    if (!sesion) throw new ErrorDominio("NO_AUTENTICADO", "Se requiere iniciar sesión");
    if (!permisos.every((p) => sesion.permisos.some((permiso) => permiso === p))) {
      throw new ErrorDominio("ACCESO_DENEGADO", "Falta el permiso solicitado");
    }
    return sesion;
  });
  t.mock.method(identidad, "reautenticacionVigente", () => true);

  const solicitud = (actor: string) => new Request("http://localhost/prueba", { headers: { "x-actor-prueba": actor } });
  const porTramite = (tramiteId: string) => ({ params: Promise.resolve({ tramiteId }) });
  const porDoc = (id: string) => ({ params: Promise.resolve({ id }) });
  async function comprobarError(res: Response, codigo: string, status = 409) {
    assert.equal(res.status, status);
    assert.equal((await res.json()).error.codigo, codigo);
  }

  const respuestaConciliacion = await conciliar(solicitud("auditor"));
  assert.equal(respuestaConciliacion.status, 200);
  const conciliacionInicial: {
    diferencias: { tipo: string; numeroTitulo: string | null }[];
    totales: { titulos: number };
  } = await respuestaConciliacion.json();
  assert.equal(conciliacionInicial.totales.titulos, 2, "El seed debe conservar los títulos de Fabián y Hugo");
  assert.deepEqual(
    conciliacionInicial.diferencias.map((d) => d.numeroTitulo + ":" + d.tipo).sort(),
    ["TIT-2026-000002:FIRMA_SIN_EVENTO", "TIT-2026-000002:TITULO_SIN_APROBACION"],
    "La conciliación inicial solo debe marcar el título huérfano de Hugo",
  );

  const antes = await audit.huellaActual();
  assert.ok(antes && !/^0+$/.test(antes.hash), "Requiere la bitácora encadenada real");
  const [certificado] = await db.select().from(certificadosFirma).where(eq(certificadosFirma.usuarioId, "firmante1"));
  assert.ok(certificado);
  assert.equal(certificado.clavePrivadaCifrada.includes(Buffer.from("PRIVATE KEY")), false);
  const pem = cripto.descifrar(certificado.clavePrivadaCifrada);
  assert.equal(pem.includes(Buffer.from("PRIVATE KEY")), true);
  pem.fill(0);

  const ana = await tramites.crear({ usuarioId: "est.ana", carreraId: "SIS", documentos: [] }, "est.ana");
  const ctx = porTramite(ana.id);
  const tiposEmisionYEntrega = ["estado.TITULO_EMITIDO", "estado.LISTA_PARA_ENTREGA"];
  async function avisosDelTramite(actor: "ana" | "carla") {
    const respuesta = await listarAvisos(solicitud(actor));
    assert.equal(respuesta.status, 200);
    const avisos: Notificacion[] = await respuesta.json();
    return avisos.filter((a) => a.tramiteId === ana.id && tiposEmisionYEntrega.includes(a.tipo))
      .map((a) => a.tipo).sort();
  }

  await comprobarError(await generar(solicitud("ana"), ctx), "ACCESO_DENEGADO", 403);
  await comprobarError(await generar(solicitud("firma"), ctx), "TRANSICION_INVALIDA");
  await tramites.setEstado(ana.id, "EN_VERIFICACION", "verificador1");
  await tramites.setEstado(ana.id, "APROBADA", "verificador1");

  const respuestas = await Promise.all([
    generar(solicitud("firma"), ctx), generar(solicitud("firma"), ctx),
  ]);
  assert.ok(respuestas.some((r) => r.ok));
  assert.ok(respuestas.every((r) => r.ok || r.status === 409));
  const documentos = (await emision.documentosDe(ana.id));
  assert.equal(documentos.length, 2);
  const acta = documentos.find((d) => d.tipo === "ACTA");
  const titulo = documentos.find((d) => d.tipo === "TITULO");
  assert.ok(acta && titulo);
  assert.match(titulo.numero ?? "", /^TIT-2026-\d{6}$/);
  assert.deepEqual((await (await generar(solicitud("firma"), ctx)).json()).documentos, documentos);

  const gaby = TRAMITES_INICIALES.find((tr) => tr.usuarioId === "est.gaby");
  assert.ok(gaby);
  const docsGaby: DocumentoEmitido[] = (await (await generar(solicitud("firma"), porTramite(gaby.id))).json()).documentos;
  const actaGaby = docsGaby.find((d) => d.tipo === "ACTA");
  assert.ok(actaGaby);
  assert.notEqual(docsGaby.find((d) => d.tipo === "TITULO")?.numero, titulo.numero);
  await comprobarError(await firmar(solicitud("mixto"), porDoc(actaGaby.id)), "SEGREGACION_FUNCIONES_VIOLADA");

  await comprobarError(await firmar(solicitud("sinOtp"), porDoc(acta.id)), "MFA_REQUERIDO", 403);
  await comprobarError(await firmar(solicitud("otpVencido"), porDoc(acta.id)), "REAUTENTICACION_REQUERIDA", 403);
  await comprobarError(await firmar(solicitud("vencido"), porDoc(acta.id)), "CERTIFICADO_INVALIDO");
  await comprobarError(await firmar(solicitud("firma"), porDoc(titulo.id)), "TRANSICION_INVALIDA");
  await db.update(certificadosFirma).set({ revocado: true }).where(eq(certificadosFirma.id, certificado.id));
  try {
    await comprobarError(await firmar(solicitud("firma"), porDoc(acta.id)), "CERTIFICADO_INVALIDO");
  } finally {
    await db.update(certificadosFirma).set({ revocado: false }).where(eq(certificadosFirma.id, certificado.id));
  }

  const actaFirmada = await firmar(solicitud("firma"), porDoc(acta.id));
  assert.equal(actaFirmada.status, 200);
  assert.equal((await actaFirmada.json()).estado, "APROBADA");
  assert.deepEqual(await avisosDelTramite("ana"), []);
  const tituloFirmado = await firmar(solicitud("firma"), porDoc(titulo.id));
  assert.equal(tituloFirmado.status, 200);
  assert.equal((await tituloFirmado.json()).estado, "TITULO_EMITIDO");
  assert.equal((await firmar(solicitud("firma"), porDoc(titulo.id))).status, 200);
  assert.deepEqual(await avisosDelTramite("ana"), ["estado.TITULO_EMITIDO"]);
  await assert.rejects(
    db.update(documentosEmision).set({ sha256: "0".repeat(64) }).where(eq(documentosEmision.id, titulo.id)),
    (e: unknown) => (e as { cause?: { code?: string } }).cause?.code === "23514",
  );
  const firmas = await db.select().from(firmasEmision).where(eq(firmasEmision.documentoId, titulo.id));
  assert.equal(firmas.length, 1);
  assert.notEqual(firmas[0].jws, titulo.sha256);

  const descarga = await descargar(solicitud("firma"), porDoc(titulo.id));
  assert.equal(descarga.status, 200);
  assert.equal(descarga.headers.get("Cache-Control"), "private, no-store");
  const pdf = Buffer.from(await descarga.arrayBuffer());
  assert.equal(huellaPdf(pdf), titulo.sha256);
  assert.equal((await PDFDocument.load(pdf)).getTitle(), "Título universitario");
  const leer = archivos.leer.bind(archivos);
  const lecturaCambiada = t.mock.method(archivos, "leer", async (id: string) => {
    const recibido = await leer(id);
    return { ...recibido, contenido: Buffer.concat([recibido.contenido, Buffer.from("prueba")]) };
  });
  assert.equal((await (await integridad(solicitud("firma"), porDoc(titulo.id))).json()).integro, false);
  await comprobarError(await descargar(solicitud("firma"), porDoc(titulo.id)), "DOCUMENTO_INMUTABLE");
  await comprobarError(await firmar(solicitud("firma"), porDoc(titulo.id)), "DOCUMENTO_INMUTABLE");
  lecturaCambiada.mock.restore();
  assert.equal((await (await integridad(solicitud("firma"), porDoc(titulo.id))).json()).integro, true);

  await comprobarError(await descargar(solicitud(""), porDoc(titulo.id)), "NO_AUTENTICADO", 401);
  await comprobarError(await descargar(solicitud("auditor"), porDoc(titulo.id)), "ACCESO_DENEGADO", 403);
  await comprobarError(await descargar(solicitud("carla"), porDoc(titulo.id)), "ACCESO_DENEGADO", 403);
  await comprobarError(await habilitar(solicitud("registro"), ctx), "REGISTRO_SNIESE_REQUERIDO");
  await comprobarError(await habilitar(solicitud("firma"), ctx), "ACCESO_DENEGADO", 403);
  assert.deepEqual(await avisosDelTramite("ana"), ["estado.TITULO_EMITIDO"]);

  t.mock.method(sniese, "estado", async (id: string) => id === ana.id
    ? { numeroRegistro: "SNIESE-PRUEBA", fechaRegistro: "2026-12-16", pendiente: false }
    : { numeroRegistro: null, fechaRegistro: null, pendiente: false });
  await tramites.setEstado(ana.id, "REMITIDA_SNIESE", "registro1");
  await tramites.setEstado(ana.id, "REGISTRADA", "registro1");
  await comprobarError(await descargar(solicitud("ana"), porDoc(titulo.id)), "ACCESO_DENEGADO", 403);
  assert.equal((await (await habilitar(solicitud("registro"), ctx)).json()).estado, "LISTA_PARA_ENTREGA");
  assert.equal((await habilitar(solicitud("registro"), ctx)).status, 200);
  assert.deepEqual(await avisosDelTramite("ana"), [...tiposEmisionYEntrega].sort());
  assert.deepEqual(await avisosDelTramite("carla"), []);
  assert.equal((await descargar(solicitud("ana"), porDoc(titulo.id))).status, 200);
  assert.deepEqual((await (await detalle(solicitud("ana"), ctx)).json()).documentos.map((d: DocumentoEmitido) => d.id), [titulo.id]);
  await comprobarError(await descargar(solicitud("ana"), porDoc(acta.id)), "ACCESO_DENEGADO", 403);
  await comprobarError(await confirmar(solicitud("carla"), ctx), "ACCESO_DENEGADO", 403);
  assert.equal((await (await confirmar(solicitud("ana"), ctx)).json()).estado, "FINALIZADA");
  assert.equal((await confirmar(solicitud("ana"), ctx)).status, 200);
  assert.deepEqual(await avisosDelTramite("ana"), [...tiposEmisionYEntrega].sort());

  if (process.env.SMTP_URL && process.env.MAILPIT_API) {
    const busqueda = new URL("/api/v1/search", process.env.MAILPIT_API);
    busqueda.searchParams.set("query", ana.id);
    const encontrados = await fetch(busqueda);
    assert.ok(encontrados.ok);
    const { messages }: { messages: { ID: string }[] } = await encontrados.json();
    const correos = await Promise.all(messages.map(async ({ ID }) => {
      const respuesta = await fetch(new URL("/api/v1/message/" + ID, busqueda));
      assert.ok(respuesta.ok);
      return await respuesta.json() as { Text: string; To: { Address: string }[] };
    }));
    const titular = ESTUDIANTES.find((e) => e.usuarioId === ana.usuarioId);
    assert.ok(titular);
    for (const texto of ["Tu título ya fue emitido.", "Tu título está disponible para descargar."]) {
      const avisos = correos.filter((correo) => correo.Text.startsWith(texto));
      assert.equal(avisos.length, 1);
      assert.deepEqual(avisos[0].To.map((d) => d.Address), [titular.correo]);
    }
  }

  const conciliacion = await emision.listarParaConciliar();
  assert.equal(conciliacion.find((tr) => tr.tramiteId === ana.id)?.entregado, true);
  assert.equal(conciliacion.find((tr) => tr.numeroTitulo === "TIT-2026-000002")?.firmadoPor, "firmante1");
  const despues = await audit.huellaActual();
  assert.ok(despues && despues.secuencia > antes.secuencia);
  assert.notEqual(despues.hash, antes.hash);

});
