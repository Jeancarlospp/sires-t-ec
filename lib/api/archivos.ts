// Preparación de archivos en el navegador. Esta revisión solo evita esperas inútiles: la
// decisión real la toma archivos.guardar en el servidor mirando el contenido (CTL-10).
import type { DocumentoEntrada } from "./tipos";

export const TAMANO_MAXIMO = 5 * 1024 * 1024;
export const TIPOS_ACEPTADOS = ["application/pdf", "image/jpeg", "image/png"] as const;
export const ACCEPT = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";

/** Documentos que pide la solicitud (RF-06). */
export const DOCUMENTOS_SOLICITUD = [
  { tipo: "CEDULA", etiqueta: "Copia de la cédula o pasaporte", obligatorio: true },
  { tipo: "FOTO", etiqueta: "Fotografía tamaño carné", obligatorio: true },
] as const;

/** Motivo de rechazo en el navegador, o null si se puede enviar. */
export function revisarArchivo(archivo: File): string | null {
  if (archivo.size === 0) return "El archivo está vacío";
  if (archivo.size > TAMANO_MAXIMO) return "El archivo supera 5 MB";
  if (!(TIPOS_ACEPTADOS as readonly string[]).includes(archivo.type)) {
    return "Solo se aceptan PDF, JPG o PNG";
  }
  return null;
}

export async function aDocumento(tipo: string, archivo: File): Promise<DocumentoEntrada> {
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  let binario = "";
  const bloque = 0x8000;
  for (let i = 0; i < bytes.length; i += bloque) {
    binario += String.fromCharCode(...bytes.subarray(i, i + bloque));
  }
  return { tipo, nombre: archivo.name, mime: archivo.type, contenidoBase64: btoa(binario) };
}

export function tamanoLegible(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
