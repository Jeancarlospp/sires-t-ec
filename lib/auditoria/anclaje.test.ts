import { test } from "node:test";
import assert from "node:assert/strict";
import { EVENTOS } from "@/lib/contracts/eventos";
import { jsonCanonico, recalcularCadena, type DatosEvento } from "./cadena";
import { anclajesPerdidos, type HuellaAnclada } from "./anclaje";

const HASH = "ab".repeat(32);

function anclaje(n: number, testigo: "CONTRALORIA" | "SNIESE", hash = HASH): DatosEvento {
  return {
    tramiteId: null,
    tipo: EVENTOS.ANCLAJE,
    actorId: "auditor1",
    resultado: "ok",
    origen: "local",
    datos: jsonCanonico({ testigo, secuencia: n, hash }),
    creadoEn: `2026-12-16T16:0${n}:00.000Z`,
  };
}

function externo(secuencia: number, testigo: "CONTRALORIA" | "SNIESE", hash = HASH): HuellaAnclada {
  return { testigo, secuencia, hash, ancladaEn: "2026-12-16T17:00:00.000Z" };
}

test("sin anclajes registrados no hay anclajes perdidos", () => {
  const eventos = recalcularCadena([{ ...anclaje(1, "SNIESE"), tipo: "tramite.estado_cambiado" }]);
  assert.deepEqual(anclajesPerdidos(eventos, [], "CONTRALORIA"), []);
});

test("un anclaje que el testigo conserva no es una diferencia", () => {
  const eventos = recalcularCadena([anclaje(1, "CONTRALORIA")]);
  assert.deepEqual(anclajesPerdidos(eventos, [externo(1, "CONTRALORIA")], "CONTRALORIA"), []);
});

test("un anclaje que el testigo ya no tiene es ANCLAJE_PERDIDO", () => {
  const eventos = recalcularCadena([anclaje(1, "CONTRALORIA")]);
  const r = anclajesPerdidos(eventos, [], "CONTRALORIA");
  assert.equal(r.length, 1);
  assert.equal(r[0].tipo, "ANCLAJE_PERDIDO");
  assert.equal(r[0].testigo, "CONTRALORIA");
  assert.equal(r[0].secuencia, 1);
  assert.equal(r[0].hashAnclado, HASH);
  assert.equal(r[0].hashActual, null);
  assert.match(r[0].detalle, /alguien borró la copia externa/);
});

test("el mismo número con otro hash cuenta como perdido", () => {
  const eventos = recalcularCadena([anclaje(1, "CONTRALORIA")]);
  const r = anclajesPerdidos(eventos, [externo(1, "CONTRALORIA", "cd".repeat(32))], "CONTRALORIA");
  assert.equal(r.length, 1);
});

test("solo se consideran los anclajes del testigo indicado", () => {
  const eventos = recalcularCadena([anclaje(1, "SNIESE"), anclaje(2, "CONTRALORIA")]);
  const r = anclajesPerdidos(eventos, [externo(2, "CONTRALORIA")], "CONTRALORIA");
  assert.deepEqual(r, []);
  // Las huellas de otro testigo no sirven como prueba para este.
  const otro = anclajesPerdidos(eventos, [externo(2, "SNIESE")], "CONTRALORIA");
  assert.equal(otro.length, 1);
});
