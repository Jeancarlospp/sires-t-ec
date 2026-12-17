import { createHash } from "node:crypto";
import { CompactSign, compactVerify, exportPKCS8, exportSPKI, generateKeyPair, importPKCS8, importSPKI } from "jose";
import { ErrorDominio } from "@/lib/contracts/errores";
import { cripto } from "@/lib/cripto";

const ALGORITMO = "RS256";

export function huellaPdf(pdf: Buffer): string {
  return createHash("sha256").update(pdf).digest("hex");
}

export function cifradoDisponible(): boolean {
  const comprobacion = Buffer.from("sires-emision");
  return !cripto.cifrar(comprobacion).equals(comprobacion);
}

export async function crearParCifrado() {
  const { privateKey, publicKey } = await generateKeyPair(ALGORITMO, {
    modulusLength: 2048,
    extractable: true,
  });
  const pem = Buffer.from(await exportPKCS8(privateKey));
  try {
    const clavePrivadaCifrada = cripto.cifrar(pem);
    if (clavePrivadaCifrada.equals(pem)) {
      throw new ErrorDominio("ERROR_INTERNO", "El cifrado de claves de firma no está disponible");
    }
    return { clavePrivadaCifrada, clavePublica: await exportSPKI(publicKey) };
  } finally {
    pem.fill(0);
  }
}

export async function firmarHuella(sha256: string, certificadoId: string, cifrada: Buffer) {
  const pem = cripto.descifrar(cifrada);
  try {
    const clave = await importPKCS8(pem.toString("utf8"), ALGORITMO);
    return await new CompactSign(Buffer.from(sha256, "hex"))
      .setProtectedHeader({ alg: ALGORITMO, kid: certificadoId })
      .sign(clave);
  } finally {
    pem.fill(0);
  }
}

export async function comprobarFirma(sha256: string, certificadoId: string, jws: string, publica: string) {
  try {
    const clave = await importSPKI(publica, ALGORITMO);
    const { payload, protectedHeader } = await compactVerify(jws, clave, { algorithms: [ALGORITMO] });
    return protectedHeader.kid === certificadoId && Buffer.from(payload).equals(Buffer.from(sha256, "hex"));
  } catch {
    return false;
  }
}
