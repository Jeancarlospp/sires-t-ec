import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { crearArchivos } from "./index";
import type { EventoNuevo } from "@/lib/contracts/puertos";

const pdf = Buffer.from("%PDF-1.7\n1 0 obj << /Type /Catalog >> endobj\ncontenido-secreto-xyz\n%%EOF\n", "latin1");
const eicar = () =>
  Buffer.from(["X5O!P%@AP[4\\PZX54(P^)7CC)7}$", "EICAR-STANDARD-", "ANTIVIRUS-TEST-FILE!$H+H*"].join(""), "latin1");

async function entorno() {
  const dir = await mkdtemp(path.join(tmpdir(), "sires-archivos-"));
  const eventos: EventoNuevo[] = [];
  const clave = randomBytes(32);
  const puerto = crearArchivos({
    directorio: () => dir,
    clave: () => clave,
    auditar: async (e) => {
      eventos.push(e);
    },
  });
  return { dir, eventos, puerto, limpiar: () => rm(dir, { recursive: true, force: true }) };
}

test("un PDF válido se guarda y se lee igual", async () => {
  const { puerto, eventos, limpiar } = await entorno();
  try {
    const g = await puerto.guardar({ contenido: pdf, nombre: "acta.pdf", mime: "application/pdf", propietarioId: "u1" });
    assert.equal(g.bytes, pdf.length);
    assert.equal(g.mime, "application/pdf");
    const leido = await puerto.leer(g.archivoId);
    assert.deepEqual(leido.contenido, pdf);
    assert.equal(leido.mime, "application/pdf");
    assert.equal(eventos.length, 0);
  } finally {
    await limpiar();
  }
});

test("en disco no se ve ni el contenido ni el nombre original", async () => {
  const { puerto, dir, limpiar } = await entorno();
  try {
    await puerto.guardar({ contenido: pdf, nombre: "cedula_juan_perez.pdf", mime: "application/pdf", propietarioId: "u1" });
    const ficheros = await readdir(dir);
    assert.equal(ficheros.length, 2);
    for (const f of ficheros) {
      const bytes = await readFile(path.join(dir, f));
      assert.equal(bytes.includes("contenido-secreto-xyz"), false);
      assert.equal(bytes.includes("%PDF"), false);
      assert.equal(bytes.includes("juan_perez"), false);
    }
    assert.equal(ficheros.some((f) => f.includes("juan")), false);
  } finally {
    await limpiar();
  }
});

test("EICAR se rechaza y registra un solo evento sin el nombre", async () => {
  const { puerto, eventos, dir, limpiar } = await entorno();
  try {
    await assert.rejects(
      puerto.guardar({ contenido: eicar(), nombre: "secreto_maria.pdf", mime: "application/pdf", propietarioId: "u1" }),
      (e: unknown) => (e as { codigo?: string }).codigo === "ARCHIVO_RECHAZADO",
    );
    assert.equal(eventos.length, 1);
    assert.equal(eventos[0].tipo, "archivos.rechazado");
    assert.equal(eventos[0].resultado, "rechazado");
    assert.deepEqual(eventos[0].datos, { motivo: "MALWARE_DE_PRUEBA" });
    assert.equal(JSON.stringify(eventos[0]).includes("maria"), false);
    assert.deepEqual(await readdir(dir), []);
  } finally {
    await limpiar();
  }
});

test("leer con una ruta o un id inexistente lanza RECURSO_NO_ENCONTRADO", async () => {
  const { puerto, limpiar } = await entorno();
  try {
    for (const id of ["../../.env", randomUUID()]) {
      await assert.rejects(
        puerto.leer(id),
        (e: unknown) => (e as { codigo?: string }).codigo === "RECURSO_NO_ENCONTRADO",
      );
    }
  } finally {
    await limpiar();
  }
});
