// Token de la cookie de sesión (CTL-04). Solo lleva el id de la sesión, firmado con HS256 para que
// no se pueda fabricar ni cambiar. No importa la base: lo usa también proxy.ts.
import { jwtVerify, SignJWT } from "jose";

export const COOKIE_SESION = "sires_sesion";
const EMISOR = "sires-t-ec";
/** Vida máxima de una sesión, aunque haya actividad. */
export const VIDA_MAXIMA_MS = 8 * 60 * 60 * 1000;

function secreto(): Uint8Array {
  const valor = process.env.SESSION_SECRET ?? "";
  // Falla cerrado: sin un secreto largo no se firma ni se acepta ninguna sesión (CTL-06).
  if (valor.length < 32) throw new Error("SESSION_SECRET ausente o demasiado corto");
  return new TextEncoder().encode(valor);
}

export async function firmarToken(sesionId: string, expiraEn: Date): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(sesionId)
    .setIssuer(EMISOR)
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiraEn.getTime() / 1000))
    .sign(secreto());
}

/** Id de sesión si la firma y el vencimiento son válidos; null en cualquier otro caso. */
export async function verificarToken(token: string | undefined | null): Promise<string | null> {
  if (!token || token.length > 2048) return null;
  try {
    const { payload } = await jwtVerify(token, secreto(), { issuer: EMISOR, algorithms: ["HS256"] });
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

export function leerCookie(req: Request, nombre = COOKIE_SESION): string | null {
  const cabecera = req.headers.get("cookie") ?? "";
  for (const par of cabecera.split(";")) {
    const i = par.indexOf("=");
    if (i < 0) continue;
    if (par.slice(0, i).trim() === nombre) return decodeURIComponent(par.slice(i + 1).trim());
  }
  return null;
}

function seguro(): string {
  return (process.env.APP_URL ?? "").startsWith("https://") ? "; Secure" : "";
}

export function cookieSesion(token: string, expiraEn: Date): string {
  const maxAge = Math.max(0, Math.floor((expiraEn.getTime() - Date.now()) / 1000));
  return `${COOKIE_SESION}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${seguro()}`;
}

export function cookieBorrada(): string {
  return `${COOKIE_SESION}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${seguro()}`;
}
