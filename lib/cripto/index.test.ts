import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { cripto, reiniciarClaveParaPruebas } from "./index";

const original = process.env.ARCHIVOS_KEY;

beforeEach(() => reiniciarClaveParaPruebas());
afterEach(() => {
  if (original === undefined) delete process.env.ARCHIVOS_KEY;
  else process.env.ARCHIVOS_KEY = original;
  reiniciarClaveParaPruebas();
});

test("con ARCHIVOS_KEY, cifrar y descifrar recuperan el dato", () => {
  process.env.ARCHIVOS_KEY = randomBytes(32).toString("base64");
  const dato = Buffer.from("clave privada de firma");
  const cifrado = cripto.cifrar(dato);
  assert.notDeepEqual(cifrado, dato);
  assert.deepEqual(cripto.descifrar(cifrado), dato);
});

test("sin ARCHIVOS_KEY lanza error (falla cerrado)", () => {
  delete process.env.ARCHIVOS_KEY;
  assert.throws(() => cripto.cifrar(Buffer.from("x")));
  assert.throws(() => cripto.descifrar(Buffer.from("x")));
});
