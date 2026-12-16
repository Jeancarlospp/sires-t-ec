import { strict as assert } from "node:assert";
import { test } from "node:test";
import { PDFDocument } from "pdf-lib";
import { huellaPdf } from "./firma";
import { crearPdf } from "./pdf";

test("el acta y el título son PDFs distintos generados con los datos académicos", async () => {
  const datos = {
    estudiante: { estudianteId: "E-DEMO", cedula: "0100000000", nombres: "Ana", apellidos: "Muñoz" },
    carrera: { carreraId: "SIS", nombre: "Ingeniería en Sistemas" },
    tituloOtorgado: "Ingeniera en Sistemas", fechaGrado: "2026-11-20", promedio: 8.75,
    calificaciones: [{ asignatura: "Programación", nota: 9.25 }],
    practicas: [{ tipo: "Pasantía", horas: 400 }],
  };
  const acta = await crearPdf("ACTA", datos, "TIT-2026-000001", "SIR-2026-000001");
  const titulo = await crearPdf("TITULO", datos, "TIT-2026-000001", "SIR-2026-000001");
  assert.equal((await PDFDocument.load(acta)).getTitle(), "Acta consolidada de graduación");
  assert.equal((await PDFDocument.load(titulo)).getTitle(), "Título universitario");
  assert.match(huellaPdf(acta), /^[0-9a-f]{64}$/);
  assert.notEqual(huellaPdf(acta), huellaPdf(titulo));
});
