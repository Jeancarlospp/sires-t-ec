import { test } from "node:test";
import assert from "node:assert/strict";
import {
  encadenar,
  jsonCanonico,
  recalcularCadena,
  verificarCadena,
  huellaDe,
  HASH_GENESIS,
  type DatosEvento,
  type EventoEncadenado,
} from "./cadena";
import { compararConAnclajes, leerMensajeAnclaje, mensajeAnclaje, type HuellaAnclada } from "./anclaje";

function evento(n: number, extra: Partial<DatosEvento> = {}): DatosEvento {
  return {
    tramiteId: `T-${n}`,
    tipo: "tramite.estado_cambiado",
    actorId: "verificador1",
    resultado: "ok",
    origen: "127.0.0.1",
    datos: jsonCanonico({ a: "EN_VERIFICACION" }),
    creadoEn: `2026-12-16T16:0${n}:00.000Z`,
    ...extra,
  };
}

function cadenaDe(n: number): EventoEncadenado[] {
  return recalcularCadena(Array.from({ length: n }, (_, i) => evento(i + 1)));
}

test("jsonCanonico ordena claves y omite undefined", () => {
  assert.equal(jsonCanonico({ b: 1, a: { d: 2, c: [3, { f: 4, e: 5 }] }, x: undefined }), '{"a":{"c":[3,{"e":5,"f":4}],"d":2},"b":1}');
  assert.throws(() => jsonCanonico({ n: NaN }));
});

test("encadena desde el génesis y verifica una cadena íntegra", () => {
  const cadena = cadenaDe(5);
  assert.equal(cadena[0].prevHash, HASH_GENESIS);
  assert.equal(cadena[1].prevHash, cadena[0].hash);
  const r = verificarCadena(cadena);
  assert.equal(r.integra, true);
  assert.deepEqual(r.huella, { secuencia: 5, hash: cadena[4].hash });
});

test("detecta un evento modificado y dice cuál", () => {
  const cadena = cadenaDe(5);
  cadena[2] = { ...cadena[2], actorId: "otro_funcionario" };
  const r = verificarCadena(cadena);
  assert.equal(r.integra, false);
  assert.equal(r.problema?.secuencia, 3);
  assert.equal(r.problema?.tipo, "HASH_NO_COINCIDE");
});

test("detecta un evento borrado en medio", () => {
  const cadena = cadenaDe(5);
  cadena.splice(1, 1);
  const r = verificarCadena(cadena);
  assert.equal(r.problema?.tipo, "SECUENCIA_FALTANTE");
  assert.equal(r.problema?.secuencia, 2);
});

test("detecta un hash cambiado para tapar la alteración del evento anterior", () => {
  const cadena = cadenaDe(4);
  cadena[1] = { ...cadena[1], hash: "f".repeat(64) };
  const r = verificarCadena(cadena);
  assert.equal(r.integra, false);
});

test("alterar y recalcular deja la cadena 'íntegra', pero el anclaje lo delata", () => {
  const original = cadenaDe(6);
  const anclajes: HuellaAnclada[] = [
    { testigo: "SNIESE", ...huellaDe(original.slice(0, 3))!, ancladaEn: "2026-12-16T17:00:00Z" },
    { testigo: "CONTRALORIA", ...huellaDe(original)!, ancladaEn: "2026-12-16T23:59:00Z" },
  ];
  assert.deepEqual(compararConAnclajes(original, anclajes), []);

  // El atacante cambia quién aprobó el evento 2 y recalcula toda la cadena.
  const datos = original.map((e, i) => (i === 1 ? { ...e, actorId: "ente.mixto" } : e));
  const falsificada = recalcularCadena(datos);
  assert.equal(verificarCadena(falsificada).integra, true, "la cadena sola no lo detecta");

  const diferencias = compararConAnclajes(falsificada, anclajes);
  assert.equal(diferencias.length, 2);
  assert.ok(diferencias.every((d) => d.tipo === "HASH_NO_COINCIDE"));
});

test("borrar los últimos eventos lo delata el anclaje", () => {
  const original = cadenaDe(5);
  const anclajes: HuellaAnclada[] = [{ testigo: "CONTRALORIA", ...huellaDe(original)!, ancladaEn: "x" }];
  const recortada = original.slice(0, 3);
  assert.equal(verificarCadena(recortada).integra, true, "la cadena sola no lo detecta");
  const [diferencia] = compararConAnclajes(recortada, anclajes);
  assert.equal(diferencia.tipo, "EVENTO_ANCLADO_NO_EXISTE");
});

test("el correo de anclaje se puede leer de vuelta y no lleva datos personales", () => {
  const huella = { secuencia: 42, hash: "a".repeat(64) };
  const { asunto, texto } = mensajeAnclaje(huella, "2026-12-16T23:59:00.000Z");
  assert.match(asunto, /2026-12-16$/);
  assert.deepEqual(leerMensajeAnclaje(texto), { huella, fecha: "2026-12-16T23:59:00.000Z" });
  assert.equal(leerMensajeAnclaje("hola"), null);
});
