// Análisis de documentos antes de aceptarlos (CTL-10; RNF-07, RF-06).
//
// Amenaza: T1204.002 (archivo malicioso). Los verificadores abren en su equipo
// los PDF que suben los estudiantes, así que un PDF con código es una puerta
// directa a los equipos del Ente. Se revisa lo que de verdad usan los PDF
// maliciosos, sin confiar en la extensión ni en el Content-Type, que controla
// el atacante.
//
// Qué se bloquea y por qué (ver modelo de amenazas, CTL-10):
// - Tipo real distinto de PDF, JPG o PNG (se mira el contenido, no el nombre).
// - Más de 5 MB (también limita el llenado del disco, AM-16).
// - Firma de prueba EICAR: demuestra que el flujo de rechazo funciona.
// - PDF con /JavaScript, /JS, /Launch, /EmbeddedFile(s), /RichMedia o /XFA:
//   código, ejecución de programas, archivos escondidos, Flash y formularios
//   XFA (pueden traer scripts sin usar /JS).
// - PDF cifrado: su contenido no se puede revisar y el verificador tampoco
//   podría leerlo. Se pide guardarlo de nuevo sin protección.
//
// Qué NO se bloquea, a propósito: /OpenAction y /AA. Muchos PDF normales los
// usan para fijar la vista inicial. Solos no ejecutan nada; si apuntan a
// JavaScript o a /Launch, ya los atrapa la regla anterior.
//
// Evasiones que se cubren:
// - Nombres escritos con códigos hexadecimales (/J#61vaScript = /JavaScript).
// - Diccionarios escondidos dentro de flujos de objetos comprimidos (/ObjStm):
//   se descomprimen, con un tope de tamaño para que un PDF "bomba" no tumbe el
//   servidor. Si no se pueden descomprimir, el PDF se rechaza: lo que no se
//   puede revisar no se acepta.
//
// Para evitar falsos positivos, solo se buscan nombres en los diccionarios,
// nunca en los datos de imágenes o páginas, donde unos bytes al azar podrían
// formar "/JS" y rechazar un PDF legítimo.

import { inflateSync } from "node:zlib";

export const TAMANO_MAXIMO = 5 * 1024 * 1024;
const TOPE_DESCOMPRESION = 20 * 1024 * 1024;

export type TipoPermitido = "pdf" | "jpg" | "png";

export type MotivoRechazo =
  | "VACIO"
  | "DEMASIADO_GRANDE"
  | "MALWARE_DE_PRUEBA"
  | "TIPO_NO_PERMITIDO"
  | "TIPO_NO_COINCIDE"
  | "PDF_CIFRADO"
  | "PDF_CON_CONTENIDO_ACTIVO"
  | "PDF_SOSPECHOSO";

export type ResultadoAnalisis =
  | { ok: true; tipo: TipoPermitido; mime: string }
  | { ok: false; motivo: MotivoRechazo; detalle: string };

const MIME: Record<TipoPermitido, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  png: "image/png",
};

const NOMBRES_PELIGROSOS = new Set([
  "JavaScript",
  "JS",
  "Launch",
  "EmbeddedFile",
  "EmbeddedFiles",
  "RichMedia",
  "XFA",
]);

// La firma EICAR se arma al ejecutar para que el antivirus del equipo no
// marque este archivo fuente como si fuera el archivo de prueba.
const EICAR = Buffer.from(
  ["X5O!P%@AP[4\\PZX54(P^)7CC)7}$", "EICAR-STANDARD-", "ANTIVIRUS-TEST-FILE!$H+H*"].join(""),
  "latin1",
);

export function analizarArchivo(contenido: Buffer, mimeDeclarado?: string): ResultadoAnalisis {
  if (contenido.length === 0) {
    return rechazo("VACIO", "El archivo está vacío");
  }
  if (contenido.length > TAMANO_MAXIMO) {
    return rechazo("DEMASIADO_GRANDE", "El archivo supera los 5 MB");
  }
  if (contenido.includes(EICAR)) {
    return rechazo("MALWARE_DE_PRUEBA", "El archivo contiene la firma de malware de prueba EICAR");
  }

  const tipo = detectarTipo(contenido);
  if (!tipo) {
    return rechazo("TIPO_NO_PERMITIDO", "Solo se aceptan PDF, JPG o PNG");
  }
  if (mimeDeclarado && normalizarMime(mimeDeclarado) !== MIME[tipo]) {
    return rechazo(
      "TIPO_NO_COINCIDE",
      `El contenido es ${tipo.toUpperCase()} pero se declaró como ${mimeDeclarado}`,
    );
  }

  if (tipo === "pdf") {
    const problema = revisarPdf(contenido);
    if (problema) {
      return problema;
    }
  }
  return { ok: true, tipo, mime: MIME[tipo] };
}

/** Nombre apto para mostrar: sin rutas ni caracteres de control, máximo 100 caracteres. */
export function nombreSeguro(nombre: string): string {
  const base = nombre.split(/[\\/]/).pop() ?? "";
  const limpio = base.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return (limpio || "documento").slice(0, 100);
}

function detectarTipo(contenido: Buffer): TipoPermitido | null {
  if (contenido.subarray(0, 5).toString("latin1") === "%PDF-") return "pdf";
  if (contenido[0] === 0xff && contenido[1] === 0xd8 && contenido[2] === 0xff) return "jpg";
  if (contenido.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "png";
  }
  return null;
}

function normalizarMime(mime: string): string {
  const base = mime.split(";")[0].trim().toLowerCase();
  return base === "image/jpg" ? "image/jpeg" : base;
}

function revisarPdf(contenido: Buffer): ResultadoAnalisis | null {
  const { diccionarios, flujos } = separarFlujos(contenido);
  const textos = [diccionarios];

  let descomprimido = 0;
  for (const flujo of flujos) {
    if (!new Set(nombresPdf(flujo.diccionario)).has("ObjStm")) continue;
    let datos: Buffer;
    try {
      datos = inflateSync(flujo.datos, { maxOutputLength: TOPE_DESCOMPRESION });
    } catch (error) {
      return esTopeExcedido(error)
        ? rechazo("PDF_SOSPECHOSO", "El PDF contiene un flujo comprimido desproporcionado")
        : rechazo("PDF_SOSPECHOSO", "El PDF tiene objetos comprimidos que no se pueden revisar");
    }
    descomprimido += datos.length;
    if (descomprimido > TOPE_DESCOMPRESION) {
      return rechazo("PDF_SOSPECHOSO", "El PDF contiene un flujo comprimido desproporcionado");
    }
    textos.push(datos.toString("latin1"));
  }

  for (const texto of textos) {
    for (const nombre of nombresPdf(texto)) {
      if (nombre === "Encrypt") {
        return rechazo("PDF_CIFRADO", "El PDF está protegido; guárdelo de nuevo sin contraseña ni restricciones");
      }
      if (NOMBRES_PELIGROSOS.has(nombre)) {
        return rechazo("PDF_CON_CONTENIDO_ACTIVO", `El PDF contiene /${nombre}, que no se permite`);
      }
    }
  }
  return null;
}

interface Flujo {
  diccionario: string;
  datos: Buffer;
}

/**
 * Separa el texto que se revisa (diccionarios y todo lo que no son datos de flujo)
 * de los datos de cada flujo, con un recorrido mínimo del PDF.
 *
 * El recorrido salta cadenas literales `( ... )`, cadenas hexadecimales `< ... >`
 * y comentarios `%`, para que la palabra "stream" escrita dentro de ellos no
 * esconda diccionarios (evasión de CTL-10). Una palabra `stream` solo inicia un
 * flujo si está fuera de esos elementos y justo después (salvo espacios) del `>>`
 * que cierra un diccionario de nivel superior: no anidado en otro diccionario ni
 * dentro de un arreglo `[ ]`, y que empieza justo después de `N G obj`. Un lector
 * tolerante lee la palabra `stream` de un diccionario anidado como una clave
 * inválida y sigue leyendo el de afuera, así que ahí no se omite nada.
 *
 * Longitud de los datos: se usa /Length del diccionario del flujo (entero directo
 * o referencia `N G R` resuelta con `N G obj <entero> endobj`). Los datos son
 * exactamente esos bytes; lo que queda entre ellos y `endstream` se revisa como
 * texto, porque un lector real puede encontrar ahí objetos escondidos.
 * Si /Length no existe, es ambiguo o no se puede resolver, los datos del flujo
 * también se revisan como texto. Es más conservador: puede rechazar algún PDF
 * legítimo, pero nunca deja pasar algo sin revisar.
 */
function separarFlujos(contenido: Buffer): { diccionarios: string; flujos: Flujo[] } {
  const texto = contenido.toString("latin1"); // latin1: un carácter por byte.
  const partes: string[] = [];
  const flujos: Flujo[] = [];
  const pila: number[] = []; // inicio de cada diccionario abierto
  let ultimoDic: { inicio: number; fin: number; superior: boolean } | null = null;
  let arreglos = 0; // arreglos `[` abiertos fuera de cadenas y comentarios
  let segmento = 0; // desde aquí hasta el siguiente dato omitido se revisa como texto
  let i = 0;

  while (i < texto.length) {
    const c = texto[i];
    if (c === "%") {
      while (i < texto.length && texto[i] !== "\r" && texto[i] !== "\n") i++;
    } else if (c === "(") {
      let nivel = 0;
      while (i < texto.length) {
        const d = texto[i];
        if (d === "\\") i++;
        else if (d === "(") nivel++;
        else if (d === ")" && --nivel === 0) break;
        i++;
      }
      i++;
    } else if (c === "<") {
      if (texto[i + 1] === "<") {
        pila.push(i);
        i += 2;
      } else {
        const cierre = texto.indexOf(">", i);
        i = cierre === -1 ? texto.length : cierre + 1;
      }
    } else if (c === "[") {
      arreglos++;
      i++;
    } else if (c === "]") {
      if (arreglos > 0) arreglos--;
      i++;
    } else if (c === ">") {
      if (texto[i + 1] === ">") {
        const inicio = pila.pop();
        i += 2;
        ultimoDic =
          inicio === undefined
            ? null
            : { inicio, fin: i, superior: pila.length === 0 && arreglos === 0 && sigueDeCabeceraObj(texto, inicio) };
      } else {
        i++;
      }
    } else if (
      c === "s" &&
      ultimoDic?.superior &&
      texto.startsWith("stream", i) &&
      /^\s*$/.test(texto.slice(ultimoDic.fin, i)) &&
      /[\r\n ]/.test(texto[i + 6] ?? "")
    ) {
      const diccionario = texto.slice(ultimoDic.inicio, ultimoDic.fin);
      ultimoDic = null;
      let datos = i + 6;
      if (texto[datos] === " ") datos++;
      if (texto[datos] === "\r") datos++;
      if (texto[datos] === "\n") datos++;

      const primerFin = texto.indexOf("endstream", datos);
      const largo = longitudDeFlujo(diccionario, texto);
      // Longitud creíble: cabe en el archivo y no pasa por encima de un "endstream".
      if (largo !== null && datos + largo <= texto.length && (primerFin === -1 || primerFin >= datos + largo)) {
        const crudo = contenido.subarray(datos, datos + largo);
        flujos.push({ diccionario, datos: crudo });
        // Los datos legítimos casi nunca traen una cabecera de objeto (`N G obj`) en texto
        // plano; un lector que reconstruye la tabla xref sobre los bytes en crudo sí
        // encontraría un objeto escondido ahí. Si la traen, se revisan como texto: solo se
        // rechaza si además hay un nombre peligroso, así que no hay rechazos de más en PDF normales.
        if (!/\b\d+\s+\d+\s+obj\b/.test(crudo.toString("latin1"))) {
          partes.push(texto.slice(segmento, datos));
          segmento = datos + largo;
        }
        i = datos + largo;
      } else {
        // Sin longitud fiable: los datos también se revisan (quedan dentro del segmento).
        const fin = primerFin === -1 ? texto.length : primerFin;
        flujos.push({ diccionario, datos: contenido.subarray(datos, fin) });
        i = fin;
      }
    } else {
      i++;
    }
  }
  partes.push(texto.slice(segmento));
  return { diccionarios: partes.join(" "), flujos };
}

/** El diccionario que empieza en `inicio` va justo después de `N G obj` (salvo espacios o comentarios). */
function sigueDeCabeceraObj(texto: string, inicio: number): boolean {
  return /\d+\s+\d+\s+obj(?:\s|%[^\r\n]*[\r\n])*$/.test(texto.slice(Math.max(0, inicio - 80), inicio));
}

/** /Length como entero directo o referencia `N G R`; null si falta, es ambiguo o no se resuelve. */
function longitudDeFlujo(diccionario: string, texto: string): number | null {
  const coincidencias = [...diccionario.matchAll(/\/Length(?![^\s/[\]<>(){}%])\s*(\d+)(?:\s+(\d+)\s+R\b)?/g)];
  if (coincidencias.length !== 1) return null;
  const [, primero, generacion] = coincidencias[0];
  if (generacion === undefined) return Number(primero);
  const objetos = [
    ...texto.matchAll(new RegExp(`(?<!\\d)${primero}\\s+${generacion}\\s+obj\\s+(\\d+)\\s+endobj`, "g")),
  ];
  return objetos.length === 1 ? Number(objetos[0][1]) : null;
}

/** Nombres PDF (/Nombre) con los códigos #xx ya decodificados. */
function* nombresPdf(texto: string): Generator<string> {
  for (const coincidencia of texto.matchAll(/\/([^\s/[\]<>(){}%]+)/g)) {
    yield coincidencia[1].replace(/#([0-9a-fA-F]{2})/g, (_, hex: string) =>
      String.fromCharCode(parseInt(hex, 16)),
    );
  }
}

function esTopeExcedido(error: unknown): boolean {
  return error instanceof RangeError || (error as { code?: string })?.code === "ERR_BUFFER_TOO_LARGE";
}

function rechazo(motivo: MotivoRechazo, detalle: string): ResultadoAnalisis {
  return { ok: false, motivo, detalle };
}
