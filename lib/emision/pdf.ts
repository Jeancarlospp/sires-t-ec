import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import type { DatosActa, DocumentoEmitido } from "@/lib/contracts/puertos";

export interface DatosAcademicosActa extends DatosActa {
  calificaciones?: { asignatura: string; nota: number }[];
  practicas?: { tipo: string; horas: number }[];
}

function envolver(texto: string, fuente: PDFFont, tamano: number, ancho: number) {
  const lineas: string[] = [];
  let linea = "";
  for (const palabra of texto.replace(/\s+/g, " ").trim().split(" ")) {
    const candidata = linea ? linea + " " + palabra : palabra;
    if (linea && fuente.widthOfTextAtSize(candidata, tamano) > ancho) {
      lineas.push(linea);
      linea = palabra;
    } else {
      linea = candidata;
    }
  }
  return [...lineas, linea];
}

export async function crearPdf(
  tipo: DocumentoEmitido["tipo"],
  datos: DatosAcademicosActa,
  numero: string,
  codigo: string,
) {
  const titulo = tipo === "ACTA" ? "Acta consolidada de graduación" : "Título universitario";
  const pdf = await PDFDocument.create();
  pdf.setTitle(titulo);
  pdf.setCreator("SIRES-T EC");
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const negrita = await pdf.embedFont(StandardFonts.HelveticaBold);

  let pagina = pdf.addPage([595.28, 841.89]);
  let y = 770;
  function escribir(texto: string, fuente = regular, tamano = 12) {
    for (const linea of envolver(texto, fuente, tamano, 483)) {
      if (y < 74) {
        pagina = pdf.addPage([595.28, 841.89]);
        y = 770;
      }
      pagina.drawText(linea, { x: 56, y, size: tamano, font: fuente, color: rgb(0.09, 0.14, 0.22) });
      y -= tamano + 9;
    }
  }

  escribir("SIRES-T EC  /  PROTOTIPO ACADÉMICO", negrita, 11);
  y -= 24;
  escribir(titulo, negrita, 25);
  y -= 16;

  const { estudiante, carrera, tituloOtorgado, fechaGrado } = datos;
  escribir("Trámite: " + codigo);
  if (tipo === "TITULO") escribir("Número de título: " + numero, negrita);
  escribir("Estudiante: " + estudiante.nombres + " " + estudiante.apellidos);
  escribir("Cédula: " + estudiante.cedula);
  escribir("Carrera: " + carrera.nombre);
  escribir("Título otorgado: " + tituloOtorgado);
  escribir("Fecha de grado: " + fechaGrado);

  if (tipo === "ACTA") {
    y -= 16;
    escribir("Calificaciones", negrita, 14);
    escribir("Promedio: " + datos.promedio.toFixed(2));
    for (const { asignatura, nota } of datos.calificaciones ?? []) {
      escribir(asignatura + ": " + nota.toFixed(2));
    }
    if (!datos.calificaciones?.length) escribir("Detalle por asignatura no proporcionado por el sistema académico.");

    y -= 16;
    escribir("Prácticas preprofesionales o servicio a la comunidad", negrita, 14);
    for (const { tipo, horas } of datos.practicas ?? []) escribir(tipo + ": " + horas + " horas");
    if (!datos.practicas?.length) escribir("Tipo y horas no proporcionados por el sistema académico.");
  }

  y -= 24;
  escribir("Documento de demostración. Firma electrónica simulada por SIRES-T EC.", regular, 10);
  return Buffer.from(await pdf.save({ useObjectStreams: false }));
}
