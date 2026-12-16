import { test } from "node:test";
import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { analizarArchivo, nombreSeguro, TAMANO_MAXIMO } from "./analisis";

const pdf = (cuerpo: string) => Buffer.from(`%PDF-1.7\n${cuerpo}\n%%EOF\n`, "latin1");
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
const eicar = () =>
  Buffer.from(["X5O!P%@AP[4\\PZX54(P^)7CC)7}$", "EICAR-STANDARD-", "ANTIVIRUS-TEST-FILE!$H+H*"].join(""), "latin1");

function motivo(contenido: Buffer, mime?: string) {
  const r = analizarArchivo(contenido, mime);
  return r.ok ? "OK" : r.motivo;
}

test("acepta PDF, JPG y PNG legítimos", () => {
  assert.equal(motivo(pdf("1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj"), "application/pdf"), "OK");
  assert.equal(motivo(JPG, "image/jpeg"), "OK");
  assert.equal(motivo(JPG, "image/jpg"), "OK");
  assert.equal(motivo(PNG, "image/png"), "OK");
});

test("rechaza archivos vacíos y de más de 5 MB", () => {
  assert.equal(motivo(Buffer.alloc(0)), "VACIO");
  const grande = Buffer.concat([pdf(""), Buffer.alloc(TAMANO_MAXIMO)]);
  assert.equal(motivo(grande), "DEMASIADO_GRANDE");
});

test("rechaza la firma EICAR, también dentro de otro archivo", () => {
  assert.equal(motivo(eicar()), "MALWARE_DE_PRUEBA");
  assert.equal(motivo(Buffer.concat([pdf("1 0 obj << >> endobj"), eicar()])), "MALWARE_DE_PRUEBA");
});

test("mira el contenido real, no la extensión ni el tipo declarado", () => {
  assert.equal(motivo(Buffer.from("<html><script>alert(1)</script></html>"), "application/pdf"), "TIPO_NO_PERMITIDO");
  assert.equal(motivo(Buffer.from("MZ\x90\x00 ejecutable", "latin1"), "application/pdf"), "TIPO_NO_PERMITIDO");
  assert.equal(motivo(PNG, "application/pdf"), "TIPO_NO_COINCIDE");
});

test("rechaza PDF con contenido activo", () => {
  assert.equal(motivo(pdf("1 0 obj << /S /JavaScript /JS (app.alert(1)) >> endobj")), "PDF_CON_CONTENIDO_ACTIVO");
  assert.equal(motivo(pdf("1 0 obj << /S /Launch /F (cmd.exe) >> endobj")), "PDF_CON_CONTENIDO_ACTIVO");
  assert.equal(motivo(pdf("1 0 obj << /Type /EmbeddedFile >> endobj")), "PDF_CON_CONTENIDO_ACTIVO");
  assert.equal(motivo(pdf("1 0 obj << /AcroForm << /XFA 5 0 R >> >> endobj")), "PDF_CON_CONTENIDO_ACTIVO");
});

test("detecta nombres escritos con códigos hexadecimales", () => {
  assert.equal(motivo(pdf("1 0 obj << /S /J#61vaScript /J#53 (x) >> endobj")), "PDF_CON_CONTENIDO_ACTIVO");
});

test("detecta JavaScript escondido en un flujo de objetos comprimido", () => {
  const escondido = deflateSync(Buffer.from("<< /S /JavaScript /JS (app.alert(1)) >>", "latin1"));
  const contenido = Buffer.concat([
    Buffer.from("%PDF-1.7\n3 0 obj << /Type /ObjStm /N 1 /First 0 /Filter /FlateDecode >>\nstream\n", "latin1"),
    escondido,
    Buffer.from("\nendstream\nendobj\n%%EOF\n", "latin1"),
  ]);
  assert.equal(motivo(contenido), "PDF_CON_CONTENIDO_ACTIVO");
});

test("rechaza un flujo de objetos que no se puede revisar", () => {
  const contenido = pdf("3 0 obj << /Type /ObjStm /Filter /FlateDecode >>\nstream\nno es zlib\nendstream\nendobj");
  assert.equal(motivo(contenido), "PDF_SOSPECHOSO");
});

test("rechaza un PDF bomba de descompresión", () => {
  const bomba = deflateSync(Buffer.alloc(25 * 1024 * 1024));
  const contenido = Buffer.concat([
    Buffer.from("%PDF-1.7\n3 0 obj << /Type /ObjStm /Filter /FlateDecode >>\nstream\n", "latin1"),
    bomba,
    Buffer.from("\nendstream\nendobj\n%%EOF\n", "latin1"),
  ]);
  assert.equal(motivo(contenido), "PDF_SOSPECHOSO");
});

test("rechaza PDF cifrados, que no se pueden revisar", () => {
  assert.equal(motivo(pdf("trailer << /Root 1 0 R /Encrypt 5 0 R >>")), "PDF_CIFRADO");
});

test("no rechaza /OpenAction ni bytes al azar dentro de una imagen", () => {
  assert.equal(motivo(pdf("1 0 obj << /Type /Catalog /OpenAction [3 0 R /Fit] >> endobj")), "OK");
  const datos = "\xff\xd8 /JS /Launch \xff\xd9";
  const imagen = pdf(`4 0 obj << /Type /XObject /Subtype /Image /Filter /DCTDecode /Length ${datos.length} >>\nstream\n${datos}\nendstream\nendobj`);
  assert.equal(motivo(imagen), "OK");
});

test("acepta un flujo con /Length indirecto que se resuelve bien", () => {
  const datos = "\xff\xd8 /JS /Launch \xff\xd9";
  const imagen = pdf(
    `4 0 obj << /Type /XObject /Subtype /Image /Length 5 0 R >>\nstream\n${datos}\nendstream\nendobj\n5 0 obj ${datos.length} endobj`,
  );
  assert.equal(motivo(imagen), "OK");
});

test("la palabra stream en una cadena o comentario no esconde contenido activo", () => {
  const enCadena = pdf("2 0 obj << /Foo (x stream) /S /JavaScript /JS (app.alert(1)) /Bar (endstream) >> endobj");
  assert.equal(motivo(enCadena), "PDF_CON_CONTENIDO_ACTIVO");
  const enComentario = pdf("% stream\n2 0 obj << /S /Launch /F (cmd.exe) >> endobj\n% endstream");
  assert.equal(motivo(enComentario), "PDF_CON_CONTENIDO_ACTIVO");
});

test("un supuesto flujo en un diccionario anidado o en un arreglo no oculta contenido activo", () => {
  const anidado = pdf(
    "1 0 obj << /Type /Catalog /OpenAction 2 0 R >> endobj\n2 0 obj << /X << /Length 34 >> stream\n/S /JavaScript /JS (app.alert(1))\nendstream >> endobj",
  );
  assert.equal(motivo(anidado), "PDF_CON_CONTENIDO_ACTIVO");
  const enArreglo = pdf(
    "2 0 obj [ << /Length 53 >> stream\n2 0 obj << /S /JavaScript /JS (x) >> endobj\nendstream ] endobj",
  );
  assert.equal(motivo(enArreglo), "PDF_CON_CONTENIDO_ACTIVO");
});

test("un objeto completo dentro de los datos de un flujo, con /Length correcto, se revisa", () => {
  const interno = "2 0 obj << /S /JavaScript /JS (x) >> endobj";
  const oculto = pdf(`3 0 obj << /Length ${interno.length} >> stream\n${interno}\nendstream endobj`);
  assert.equal(motivo(oculto), "PDF_CON_CONTENIDO_ACTIVO");
});

test("un objeto escondido dentro de los datos declarados de un flujo se revisa", () => {
  const escondido = pdf(
    "1 0 obj << /Length 5 >> stream\nAAAAA\n2 0 obj << /S /JavaScript /JS (x) >> endobj\nendstream\nendobj",
  );
  assert.equal(motivo(escondido), "PDF_CON_CONTENIDO_ACTIVO");
});

test("nombreSeguro quita rutas y caracteres de control", () => {
  assert.equal(nombreSeguro("C:\\fakepath\\..\\cedula.pdf"), "cedula.pdf");
  assert.equal(nombreSeguro("../../etc/passwd"), "passwd");
  assert.equal(nombreSeguro("a\u0000b\nc.pdf"), "abc.pdf");
  assert.equal(nombreSeguro(""), "documento");
  assert.equal(nombreSeguro("x".repeat(300)).length, 100);
});
