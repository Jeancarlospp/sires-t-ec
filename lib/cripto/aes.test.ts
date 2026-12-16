import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { cifrar, descifrar, claveDesdeBase64 } from "./aes";
import { guardarCifrado, leerDescifrado, eliminar, sha256 } from "../archivos/almacen";

const clave = randomBytes(32);

test("cifra y descifra; dos cifrados del mismo dato son distintos (IV aleatorio)", () => {
  const dato = Buffer.from("cédula 1712345678");
  const a = cifrar(dato, clave);
  const b = cifrar(dato, clave);
  assert.notDeepEqual(a, b);
  assert.deepEqual(descifrar(a, clave), dato);
});

test("detecta un paquete alterado o una clave equivocada", () => {
  const paquete = cifrar(Buffer.from("título"), clave);
  paquete[paquete.length - 1] ^= 1;
  assert.throws(() => descifrar(paquete, clave));
  assert.throws(() => descifrar(cifrar(Buffer.from("x"), clave), randomBytes(32)));
});

test("claveDesdeBase64 exige 32 bytes", () => {
  assert.equal(claveDesdeBase64(clave.toString("base64")).length, 32);
  assert.throws(() => claveDesdeBase64(undefined));
  assert.throws(() => claveDesdeBase64(randomBytes(16).toString("base64")));
});

test("el almacén guarda cifrado, con nombre aleatorio, y rechaza rutas inventadas", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "sires-"));
  try {
    const contenido = Buffer.from("%PDF-1.7 documento de prueba");
    const guardado = await guardarCifrado(dir, contenido, clave);

    assert.equal(guardado.sha256, sha256(contenido));
    const [archivo] = await readdir(dir);
    assert.equal(archivo, `${guardado.archivoId}.bin`);
    const enDisco = await readFile(path.join(dir, archivo));
    assert.equal(enDisco.includes(contenido), false, "en disco no debe verse el contenido");

    assert.deepEqual(await leerDescifrado(dir, guardado.archivoId, clave), contenido);
    await assert.rejects(leerDescifrado(dir, "../../.env", clave), /inválido/);

    await eliminar(dir, guardado.archivoId);
    assert.deepEqual(await readdir(dir), []);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
