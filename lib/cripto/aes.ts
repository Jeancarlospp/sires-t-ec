// Cifrado simétrico de documentos y claves de firma (CTL-16, CTL-21; RNF-02).
//
// AES-256-GCM: además de ocultar el contenido, detecta si alguien modificó el
// texto cifrado (la etiqueta de autenticación deja de coincidir).
// Cada cifrado usa un IV aleatorio de 12 bytes: repetir un IV con la misma
// clave rompe GCM, así que nunca se deriva ni se reutiliza.
//
// Formato del paquete: versión (1 byte) | IV (12) | etiqueta (16) | datos cifrados.

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const VERSION = 1;
const LARGO_CLAVE = 32;
const LARGO_IV = 12;
const LARGO_ETIQUETA = 16;
const CABECERA = 1 + LARGO_IV + LARGO_ETIQUETA;

/** Convierte la clave del `.env` (base64 de 32 bytes) en un Buffer; falla si no es válida. */
export function claveDesdeBase64(valor: string | undefined): Buffer {
  if (!valor) {
    throw new Error("Falta la clave de cifrado en las variables de entorno");
  }
  const clave = Buffer.from(valor, "base64");
  if (clave.length !== LARGO_CLAVE) {
    throw new Error("La clave de cifrado debe tener 32 bytes en base64");
  }
  return clave;
}

export function cifrar(datos: Buffer, clave: Buffer): Buffer {
  validarClave(clave);
  const iv = randomBytes(LARGO_IV);
  const cifrador = createCipheriv("aes-256-gcm", clave, iv);
  const cifrado = Buffer.concat([cifrador.update(datos), cifrador.final()]);
  const etiqueta = cifrador.getAuthTag();
  return Buffer.concat([Buffer.from([VERSION]), iv, etiqueta, cifrado]);
}

/** Lanza un error si el paquete fue alterado o la clave no corresponde. */
export function descifrar(paquete: Buffer, clave: Buffer): Buffer {
  validarClave(clave);
  if (paquete.length < CABECERA || paquete[0] !== VERSION) {
    throw new Error("Paquete cifrado inválido");
  }
  const iv = paquete.subarray(1, 1 + LARGO_IV);
  const etiqueta = paquete.subarray(1 + LARGO_IV, CABECERA);
  const cifrado = paquete.subarray(CABECERA);
  const descifrador = createDecipheriv("aes-256-gcm", clave, iv);
  descifrador.setAuthTag(etiqueta);
  return Buffer.concat([descifrador.update(cifrado), descifrador.final()]);
}

function validarClave(clave: Buffer): void {
  if (clave.length !== LARGO_CLAVE) {
    throw new Error("La clave de cifrado debe tener 32 bytes");
  }
}
