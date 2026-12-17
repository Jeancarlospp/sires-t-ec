import assert from "node:assert/strict";
import { after, test } from "node:test";
import { z } from "zod";
import { conErrores, ErrorDominio } from "@/lib/contracts/errores";
import { cedulaValida } from "@/lib/contracts/esquemas";
import { EVENTOS } from "@/lib/contracts/eventos";
import { academico } from "@/lib/academico";
import { emision } from "@/lib/emision";
import { CUENTAS_ENTE, ESTUDIANTES, TRAMITES_INICIALES } from "@/lib/contracts/seed";
import { ESTADOS, ESTADOS_FINALES, TRANSICIONES } from "@/lib/contracts/tramite";
import { sql } from "@/lib/db";

// Con DATABASE_URL (como en CI) emisión consulta PostgreSQL: sin cerrar el cliente, el proceso
// de la prueba no termina nunca.
after(() => sql.end());

const peticion = () => new Request("http://local.test/api/prueba");

test("cada estado tiene entrada en TRANSICIONES y los destinos existen", () => {
  for (const estado of ESTADOS) {
    assert.ok(estado in TRANSICIONES, `falta ${estado}`);
    for (const destino of TRANSICIONES[estado]) {
      assert.ok(ESTADOS.includes(destino), `destino desconocido ${destino}`);
    }
  }
});

test("los estados finales no tienen salidas", () => {
  for (const estado of ESTADOS_FINALES) {
    assert.deepEqual(TRANSICIONES[estado], []);
  }
});

test("las cédulas del seed son válidas y una alterada no lo es", () => {
  for (const e of ESTUDIANTES) {
    assert.ok(cedulaValida(e.cedula), `cédula inválida de ${e.usuarioId}`);
    const ultimo = Number(e.cedula[9]);
    const alterada = e.cedula.slice(0, 9) + String((ultimo + 1) % 10);
    assert.equal(cedulaValida(alterada), false);
  }
  assert.equal(cedulaValida("123"), false);
  assert.equal(cedulaValida("abcdefghij"), false);
});

test("las cuentas del Ente del seed están completas", () => {
  assert.equal(CUENTAS_ENTE.length, 6);
});

test("los valores de EVENTOS son únicos e incluyen los obligatorios", () => {
  const valores = Object.values(EVENTOS);
  assert.equal(new Set(valores).size, valores.length);
  assert.equal(EVENTOS.ESTADO_CAMBIADO, "tramite.estado_cambiado");
  assert.equal(EVENTOS.TITULO_FIRMADO, "emision.titulo_firmado");
});

test("conErrores convierte ErrorDominio en su estado HTTP", async () => {
  const ruta = conErrores(async () => {
    throw new ErrorDominio("TRANSICION_INVALIDA", "no permitida");
  });
  const res = await ruta(peticion());
  assert.equal(res.status, 409);
  const cuerpo = await res.json();
  assert.equal(cuerpo.error.codigo, "TRANSICION_INVALIDA");
  assert.equal(cuerpo.error.mensaje, "no permitida");
});

test("conErrores convierte ZodError en 400 sin repetir el valor recibido", async () => {
  const ruta = conErrores(async () => {
    z.object({ edad: z.number() }).parse({ edad: "secreto-123" });
    return new Response("ok");
  });
  const res = await ruta(peticion());
  assert.equal(res.status, 400);
  const cuerpo = await res.json();
  assert.equal(cuerpo.error.codigo, "VALIDACION_INVALIDA");
  assert.ok(String(cuerpo.error.mensaje).startsWith("edad"));
  assert.ok(!JSON.stringify(cuerpo).includes("secreto-123"));
});

test("conErrores oculta cualquier otro error como 500", async () => {
  const original = console.error;
  console.error = () => {};
  try {
    const ruta = conErrores(async () => {
      throw new Error("SELECT * FROM secretos falló en la línea 42");
    });
    const res = await ruta(peticion());
    assert.equal(res.status, 500);
    const texto = JSON.stringify(await res.json());
    assert.ok(texto.includes("ERROR_INTERNO"));
    assert.ok(!texto.includes("SELECT"));
    assert.ok(!texto.includes("secretos"));
    assert.ok(!texto.includes("at "));
  } finally {
    console.error = original;
  }
});

test("conErrores conserva los argumentos extra del handler", async () => {
  const ruta = conErrores(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
    const { id } = await ctx.params;
    return Response.json({ id });
  });
  const res = await ruta(peticion(), { params: Promise.resolve({ id: "abc" }) });
  assert.deepEqual(await res.json(), { id: "abc" });
});

test("conErrores no registra el mensaje original, solo nombre y SQLSTATE (CTL-22)", async () => {
  const original = console.error;
  const registros: string[] = [];
  console.error = (...args: unknown[]) => {
    registros.push(args.map(String).join(" "));
  };
  try {
    const ruta = conErrores(async () => {
      const error = new Error('invalid input syntax for type uuid: "1701234567"');
      (error as Error & { code: string }).code = "22P02";
      throw error;
    });
    const res = await ruta(peticion());
    assert.equal(res.status, 500);
    assert.equal(registros.length, 1);
    assert.ok(!registros[0].includes("1701234567"));
    assert.ok(!registros[0].includes("invalid input"));
    assert.ok(registros[0].includes("code=22P02"));
  } finally {
    console.error = original;
  }
});

test("el título huérfano apunta a un trámite en estado final sin aprobadoPor", async () => {
  const titulos = await emision.listarParaConciliar();
  const huerfano = titulos.find((t) => t.numeroTitulo === "TIT-2026-000002");
  assert.ok(huerfano, "falta el título huérfano");
  const tramite = TRAMITES_INICIALES.find((t) => t.id === huerfano.tramiteId);
  assert.ok(tramite, "el trámite del huérfano no está en el seed");
  assert.ok(ESTADOS_FINALES.includes(tramite.estado));
  assert.equal(tramite.aprobadoPor, null);
  const docs = await emision.documentosDe(huerfano.tramiteId);
  assert.ok(docs.some((d) => d.tipo === "TITULO" && d.firmado && d.numero === "TIT-2026-000002"));
});

test("integridad referencial: cada trámite del seed tiene su estudiante", async () => {
  for (const t of TRAMITES_INICIALES) {
    const e = ESTUDIANTES.find((x) => x.usuarioId === t.usuarioId);
    assert.ok(e, `falta el estudiante ${t.usuarioId}`);
    assert.equal(e.estudianteId, t.estudianteId);
    assert.equal(e.carreraId, t.carreraId);
  }
  const hugo = await academico.estudiante("est.hugo");
  assert.equal(hugo.estudianteId, "E-0007");
  assert.equal(hugo.cedula, "0708901236");
  const acta = await academico.datosActa("E-0007", "SIS");
  assert.equal(acta.estudiante.estudianteId, "E-0007");
});
