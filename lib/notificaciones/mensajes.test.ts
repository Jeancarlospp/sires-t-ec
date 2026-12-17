import assert from "node:assert/strict";
import { test } from "node:test";
import { mensajeCorreo, tipoParaPanel } from "./mensajes";

const ID = "00000000-0000-4000-8000-000000000001";
const APP = "http://localhost:3000";

test("el correo trae solo el estado y un enlace a la aplicación (CTL-24)", () => {
  const { asunto, texto } = mensajeCorreo("tramite.observado", ID, APP);
  assert.ok(texto.includes("observación"));
  assert.deepEqual([...(texto.match(/https?:\S+/g) ?? [])], [`${APP}/tramite/${ID}`]);
  assert.ok(!/\d/.test(asunto));
});

test("un tipo desconocido usa el texto genérico y no se copia en el correo", () => {
  for (const tipo of ["otro.evento", "constructor", "x.1701234567"]) {
    const { asunto, texto } = mensajeCorreo(tipo, ID, APP);
    assert.ok(texto.startsWith("Tu trámite tiene una novedad."));
    assert.ok(!(asunto + texto).includes(tipo));
  }
});

test("el panel recibe el estado cuando el aviso comunica uno", () => {
  assert.equal(tipoParaPanel("tramite.aprobado"), "estado.APROBADA");
  assert.equal(tipoParaPanel("tramite.reenviado"), "tramite.reenviado");
});
