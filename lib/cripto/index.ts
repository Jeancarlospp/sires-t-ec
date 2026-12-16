// Puerto de cifrado real: AES-256-GCM con la clave de ARCHIVOS_KEY.
//
// CTL-16: la clave privada de firma de Solano se guarda cifrada con este puerto.
// La clave se lee al usarla (perezosa y cacheada), no al importar: `next build`
// importa los módulos sin `.env`.
import type { PuertoCripto } from "@/lib/contracts/puertos";
import { claveDesdeBase64, cifrar, descifrar } from "./aes";

let claveCache: Buffer | null = null;

function clave(): Buffer {
  // Falla cerrado: sin clave válida lanza error y nunca se guarda nada en claro.
  claveCache ??= claveDesdeBase64(process.env.ARCHIVOS_KEY);
  return claveCache;
}

/** Solo para pruebas: olvida la clave cacheada para releer ARCHIVOS_KEY. */
export function reiniciarClaveParaPruebas(): void {
  claveCache = null;
}

export const cripto: PuertoCripto = {
  cifrar: (d: Buffer): Buffer => cifrar(d, clave()),
  descifrar: (d: Buffer): Buffer => descifrar(d, clave()),
};
