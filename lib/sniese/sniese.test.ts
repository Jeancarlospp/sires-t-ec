// Pruebas del registro en el SNIESE: reglas puras y flujo con PostgreSQL. Los puertos de otros
// módulos se sustituyen en la prueba, y cada caso usa un trámite con id aleatorio que se borra al
// final, para no tocar los datos del seed que usan otras pruebas.
import { strict as assert } from "node:assert";
import { createHash, randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import { academico } from "@/lib/academico";
import { audit } from "@/lib/auditoria";
import type { EstadoTramite } from "@/lib/contracts/tramite";
import { db, sql } from "@/lib/db";
import { emision } from "@/lib/emision";
import { tramites } from "@/lib/tramites";
import {
  cambiarModo,
  consultaPublica,
  procesarCola,
  remitirTitulo,
  sniese,
} from "./index";
import { camposFaltantes, claveIdempotencia, type DatosRemision, numeroRegistro } from "./reglas";
import { envios, huellasRecibidas, registros, simulador } from "./schema";

const completos: DatosRemision = {
  tramiteId: "t",
  numeroTitulo: "TIT-2026-000009",
  sha256Titulo: "a".repeat(64),
  tituloFirmado: true,
  titular: "Nombre Apellido",
  identificacion: "1701234567",
  tituloOtorgado: "Ingeniero/a",
  carrera: "Sistemas",
  fechaGrado: "2026-11-20",
  institucion: "IES",
  huella: { secuencia: 1, hash: "b".repeat(64) },
};

test("no se remite si falta un campo obligatorio, y se dice cuál (RF-17)", () => {
  assert.deepEqual(camposFaltantes(completos), []);
  assert.deepEqual(camposFaltantes({ ...completos, numeroTitulo: null }), ["número de título"]);
  assert.ok(camposFaltantes({ ...completos, tituloFirmado: false }).includes("firma del título"));
  assert.ok(camposFaltantes({ ...completos, huella: null }).includes("huella de la bitácora"));
  assert.ok(camposFaltantes({ ...completos, sha256Titulo: "xyz" }).includes("huella SHA-256 válida"));
  assert.ok(camposFaltantes({ ...completos, titular: "  " }).includes("nombre del titular"));
});

test("la clave de idempotencia y el número de registro tienen formato fijo (RNF-20)", () => {
  assert.equal(claveIdempotencia("abc", 1), "abc:1");
  assert.notEqual(claveIdempotencia("abc", 1), claveIdempotencia("abc", 2));
  assert.equal(numeroRegistro(2026, 7), "SNIESE-2026-000007");
});

test("registro en el SNIESE con PostgreSQL", async (t) => {
  const tramiteId = randomUUID();
  const pdf = Buffer.from(`titulo ${tramiteId}`);
  const sha256 = createHash("sha256").update(pdf).digest("hex");
  let estado: EstadoTramite = "TITULO_EMITIDO";
  const transiciones: string[] = [];
  const [modoPrevio] = await db.select().from(simulador).where(eq(simulador.id, 1));

  t.after(async () => {
    const ids = (await db.select({ id: envios.id }).from(envios).where(eq(envios.tramiteId, tramiteId))).map((e) => e.id);
    if (ids.length) await db.delete(huellasRecibidas).where(inArray(huellasRecibidas.envioId, ids));
    await db.delete(registros).where(eq(registros.tramiteId, tramiteId));
    await db.delete(envios).where(eq(envios.tramiteId, tramiteId));
    await cambiarModo((modoPrevio?.modo as "registrar") ?? "registrar", modoPrevio?.motivoObservacion ?? null);
    await sql.end();
  });

  const tramite = () => ({
    id: tramiteId, codigo: "SIR-PRUEBA", usuarioId: "est.prueba", estudianteId: "E-9", carreraId: "SIS",
    estado, intentos: 1, aprobadoPor: "verificador1", creadoEn: "", actualizadoEn: "",
  });
  t.mock.method(tramites, "get", async () => tramite());
  t.mock.method(tramites, "setEstado", async (_id: string, nuevo: EstadoTramite) => {
    transiciones.push(`${estado}->${nuevo}`);
    estado = nuevo;
    return tramite();
  });
  t.mock.method(emision, "documentosDe", async () => [
    { id: randomUUID(), tramiteId, tipo: "TITULO" as const, numero: `TIT-P-${tramiteId.slice(0, 8)}`, sha256, firmado: true, firmadoPor: "firmante1" },
  ]);
  t.mock.method(academico, "datosActa", async () => ({
    estudiante: { estudianteId: "E-9", cedula: "1701234567", nombres: "Nombre", apellidos: "Apellido" },
    carrera: { carreraId: "SIS", nombre: "Ingeniería en Sistemas" },
    tituloOtorgado: "Ingeniero/a en Sistemas",
    fechaGrado: "2026-11-20",
    promedio: 9,
  }));
  t.mock.method(audit, "huellaActual", async () => ({ secuencia: 42, hash: "c".repeat(64) }));
  t.mock.method(audit, "emit", async () => {});

  await t.test("con el SNIESE caído el envío queda en cola y no se puede entregar", async () => {
    await cambiarModo("caido", null);
    const r = await remitirTitulo(tramiteId, "registro1", "prueba");
    assert.equal(r.estado, "PENDIENTE");
    assert.deepEqual(transiciones, ["TITULO_EMITIDO->REMITIDA_SNIESE"]);
    const e = await sniese.estado(tramiteId);
    assert.equal(e.pendiente, true);
    assert.equal(e.numeroRegistro, null);
    // Remitir de nuevo reutiliza el mismo envío (RNF-20).
    const otra = await remitirTitulo(tramiteId, "registro1", "prueba");
    assert.equal(otra.envioId, r.envioId);
    const lista = await db.select().from(envios).where(eq(envios.tramiteId, tramiteId));
    assert.equal(lista.length, 1);
  });

  await t.test("al levantarse, varios reintentos simultáneos dejan un solo registro", async () => {
    await cambiarModo("registrar", null);
    await Promise.all([procesarCola("registro1", "prueba"), procesarCola("registro1", "prueba"), procesarCola("registro1", "prueba")]);
    const regs = await db.select().from(registros).where(eq(registros.tramiteId, tramiteId));
    assert.equal(regs.length, 1);
    assert.equal(estado, "REGISTRADA");
    assert.equal(transiciones.filter((x) => x.endsWith("->REGISTRADA")).length, 1);
    const e = await sniese.estado(tramiteId);
    assert.equal(e.pendiente, false);
    assert.match(e.numeroRegistro ?? "", /^SNIESE-\d{4}-\d{6}$/);
  });

  await t.test("el SNIESE guarda la huella de la bitácora que recibió (CTL-19)", async () => {
    const huellas = await sniese.huellasRecibidas();
    assert.ok(huellas.some((h) => h.secuencia === 42 && h.hash === "c".repeat(64)));
    const conciliar = await sniese.listarParaConciliar();
    assert.ok(conciliar.some((r) => r.tramiteId === tramiteId && r.numeroRegistro));
  });

  await t.test("la consulta pública reconoce el título por su huella y no expone la identificación", async () => {
    const r = await consultaPublica(sha256);
    assert.equal(r.registrado, true);
    assert.ok(!JSON.stringify(r).includes("1701234567"));
    assert.deepEqual(await consultaPublica("0".repeat(64)), { registrado: false });
    await assert.rejects(consultaPublica("no-es-hash"), { codigo: "VALIDACION_INVALIDA" });
  });

  await t.test("un título ya registrado no se vuelve a remitir", async () => {
    await assert.rejects(remitirTitulo(tramiteId, "registro1", "prueba"), { codigo: "TRANSICION_INVALIDA" });
  });

  await t.test("con el modo observar el trámite vuelve con la observación y se puede reenviar (RF-19)", async () => {
    // Otro trámite en el mismo caso de prueba no es necesario: se simula el flujo sobre un estado nuevo.
    await db.delete(registros).where(eq(registros.tramiteId, tramiteId));
    estado = "TITULO_EMITIDO";
    await cambiarModo("observar", "SIMULADO: corrija la denominación");
    const r = await remitirTitulo(tramiteId, "registro1", "prueba");
    assert.equal(r.estado, "OBSERVADO");
    assert.equal(estado, "OBSERVADA_SNIESE");
    await cambiarModo("registrar", null);
    const reenvio = await remitirTitulo(tramiteId, "registro1", "prueba");
    assert.equal(reenvio.estado, "REGISTRADO");
    assert.notEqual(reenvio.envioId, r.envioId);
    assert.equal(estado, "REGISTRADA");
  });
});
