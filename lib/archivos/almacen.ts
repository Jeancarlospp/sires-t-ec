// Almacenamiento de documentos en disco (CTL-11, CTL-21).
//
// - Fuera de la carpeta pública: el servidor nunca sirve ni ejecuta estos archivos.
// - Nombre aleatorio (UUID): no se pueden adivinar rutas y el nombre que envía
//   el usuario nunca toca el sistema de archivos.
// - Siempre cifrados con AES-256-GCM.
// - El SHA-256 se calcula sobre el contenido original, para comprobar integridad.

import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { cifrar, descifrar } from "../cripto/aes";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export interface ArchivoGuardado {
  archivoId: string;
  sha256: string;
  bytes: number;
}

export async function guardarCifrado(
  directorio: string,
  contenido: Buffer,
  clave: Buffer,
): Promise<ArchivoGuardado> {
  const archivoId = randomUUID();
  await mkdir(directorio, { recursive: true });
  // "wx": falla si el archivo ya existe en vez de sobrescribirlo.
  await writeFile(rutaDe(directorio, archivoId), cifrar(contenido, clave), { flag: "wx" });
  return { archivoId, sha256: sha256(contenido), bytes: contenido.length };
}

export async function leerDescifrado(
  directorio: string,
  archivoId: string,
  clave: Buffer,
): Promise<Buffer> {
  return descifrar(await readFile(rutaDe(directorio, archivoId)), clave);
}

export async function eliminar(directorio: string, archivoId: string): Promise<void> {
  await rm(rutaDe(directorio, archivoId), { force: true });
}

export function sha256(contenido: Buffer): string {
  return createHash("sha256").update(contenido).digest("hex");
}

/** Solo acepta UUID: impide rutas como "../../.env" (path traversal). */
function rutaDe(directorio: string, archivoId: string): string {
  if (!UUID.test(archivoId)) {
    throw new Error("Identificador de archivo inválido");
  }
  return path.join(directorio, `${archivoId}.bin`);
}

// ---------- Metadatos cifrados ----------
// El nombre original del archivo puede traer datos personales (por ejemplo
// "cedula_juan_perez.pdf"), por eso los metadatos también van cifrados (CTL-21).

export async function guardarMetadatos(
  directorio: string,
  archivoId: string,
  objeto: unknown,
  clave: Buffer,
): Promise<void> {
  const ruta = rutaMetaDe(directorio, archivoId);
  await mkdir(directorio, { recursive: true });
  await writeFile(ruta, cifrar(Buffer.from(JSON.stringify(objeto), "utf8"), clave), { flag: "wx" });
}

export async function leerMetadatos<T = unknown>(
  directorio: string,
  archivoId: string,
  clave: Buffer,
): Promise<T> {
  const claro = descifrar(await readFile(rutaMetaDe(directorio, archivoId)), clave);
  return JSON.parse(claro.toString("utf8")) as T;
}

/** Misma validación de UUID que `rutaDe`: impide path traversal. */
function rutaMetaDe(directorio: string, archivoId: string): string {
  if (!UUID.test(archivoId)) {
    throw new Error("Identificador de archivo inválido");
  }
  return path.join(directorio, `${archivoId}.meta`);
}
