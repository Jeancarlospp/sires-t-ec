import assert from "node:assert/strict";
import { test } from "node:test";
import { ESTUDIANTES } from "@/lib/contracts/seed";
import { TRANSICIONES } from "@/lib/contracts/tramite";
import {
  ESTADOS_ACTIVOS,
  MAX_INTENTOS,
  checklistCompleto,
  codigoDe,
  estadoTrasReenvio,
  identificacionValida,
  intentosRestantes,
  observacionesRespondidas,
  puedeReenviar,
} from "./reglas";

test("el correlativo del código tiene seis dígitos y no colisiona con el seed", () => {
  assert.equal(codigoDe(6), "SIR-2026-000006");
  assert.equal(codigoDe(123456), "SIR-2026-123456");
});

test("los estados activos excluyen los finales y respetan las transiciones", () => {
  assert.ok(!ESTADOS_ACTIVOS.includes("CERRADA"));
  assert.ok(!ESTADOS_ACTIVOS.includes("FINALIZADA"));
  for (const estado of ESTADOS_ACTIVOS) {
    assert.ok(estado in TRANSICIONES);
  }
});

test("el quinto intento de subsanación termina en atención presencial (RF-35)", () => {
  assert.equal(estadoTrasReenvio(MAX_INTENTOS - 1), "EN_VERIFICACION");
  assert.equal(estadoTrasReenvio(MAX_INTENTOS), "ATENCION_PRESENCIAL");
  assert.ok(TRANSICIONES.OBSERVADA.includes("EN_VERIFICACION"));
  assert.ok(TRANSICIONES.EN_VERIFICACION.includes("ATENCION_PRESENCIAL"));
  assert.equal(intentosRestantes(4), 1);
  assert.equal(intentosRestantes(5), 0);
});

test("solo se reenvía desde OBSERVADA (RF-12)", () => {
  assert.equal(puedeReenviar("OBSERVADA"), true);
  assert.equal(puedeReenviar("EN_VERIFICACION"), false);
  assert.equal(puedeReenviar("APROBADA"), false);
});

test("no se aprueba con checklist vacío o con un ítem no conforme (RF-10)", () => {
  assert.equal(checklistCompleto([]), false);
  assert.equal(checklistCompleto([{ conforme: true }, { conforme: false }]), false);
  assert.equal(checklistCompleto([{ conforme: true }, { conforme: true }]), true);
});

test("todas las observaciones deben estar respondidas (RF-12)", () => {
  assert.equal(observacionesRespondidas([]), true);
  assert.equal(observacionesRespondidas([{ respondida: true }]), true);
  assert.equal(observacionesRespondidas([{ respondida: true }, { respondida: false }]), false);
});

test("valida cédulas ecuatorianas y acepta pasaporte (RF-09)", () => {
  for (const e of ESTUDIANTES) {
    assert.equal(identificacionValida(e.cedula), true, e.usuarioId);
    const ultimo = Number(e.cedula[9]);
    const alterada = e.cedula.slice(0, 9) + String((ultimo + 1) % 10);
    assert.equal(identificacionValida(alterada), false);
  }
  assert.equal(identificacionValida("ABC12345"), true);
  assert.equal(identificacionValida("123"), false);
});
