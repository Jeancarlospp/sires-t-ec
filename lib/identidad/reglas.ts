// Reglas puras de identidad: sin base ni red. Se prueban en identidad.test.ts.
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import type { Rol } from "@/lib/contracts/permisos";

/** CTL-02 / RNF-05 */
export const MAX_FALLOS = 5;
export const BLOQUEO_MS = 15 * 60 * 1000;
export const OTP_VIGENCIA_MS = 5 * 60 * 1000;
export const OTP_MAX_INTENTOS = 3;
/** CTL-15: la reautenticación vale 5 minutos. */
export const REAUTENTICACION_MS = 5 * 60 * 1000;
/** Una sesión del Ente sin segundo factor solo sirve para ingresar el código. */
export const SESION_PENDIENTE_MS = 10 * 60 * 1000;

/** RNF-05: el Ente expira a los 15 minutos sin actividad; el estudiante a los 30. */
export function inactividadMaxima(rol: Rol): number {
  return rol === "ENTE" ? 15 * 60 * 1000 : 30 * 60 * 1000;
}

export function estaBloqueado(bloqueadoHasta: Date | null, ahora = new Date()): boolean {
  return !!bloqueadoHasta && bloqueadoHasta.getTime() > ahora.getTime();
}

/** Tras un fallo: ¿se bloquea la cuenta? */
export function debeBloquear(fallosTrasEsteIntento: number): boolean {
  return fallosTrasEsteIntento >= MAX_FALLOS;
}

export function sesionVigente(
  s: { expiraEn: Date; ultimaActividad: Date; revocadaEn: Date | null },
  rol: Rol,
  ahora = new Date(),
): boolean {
  if (s.revocadaEn) return false;
  if (s.expiraEn.getTime() <= ahora.getTime()) return false;
  return ahora.getTime() - s.ultimaActividad.getTime() <= inactividadMaxima(rol);
}

export function reautenticacionVigente(reautenticadoEn: Date | null, ahora = new Date()): boolean {
  if (!reautenticadoEn) return false;
  const edad = ahora.getTime() - reautenticadoEn.getTime();
  return edad >= 0 && edad <= REAUTENTICACION_MS;
}

/** Código de 6 dígitos con un generador criptográfico. */
export function generarCodigo(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

/** HMAC del código atado a la sesión: una copia de la tabla no revela códigos ni sirve en otra sesión. */
export function hashCodigo(sesionId: string, codigo: string, secreto: string): string {
  return createHmac("sha256", secreto).update(`${sesionId}:${codigo}`).digest("hex");
}

export function mismoHash(a: string, b: string): boolean {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}

/** Identificador escrito por la persona: cédula, pasaporte o usuario del Ente. */
export function normalizarIdentificador(valor: string): string {
  return valor.trim().toLowerCase();
}

// ---------- Agilidad criptográfica de contraseñas (CTL-01) ----------

/**
 * Política vigente para guardar contraseñas. Cada hash guarda en su texto el algoritmo y los
 * parámetros con que se calculó (formato PHC: `$argon2id$v=19$m=...,t=...,p=...$sal$hash`), así
 * que se puede cambiar esta política sin invalidar las contraseñas guardadas: al siguiente ingreso
 * correcto, `requiereRehash` detecta el hash viejo y se recalcula con la política nueva.
 * Valores mínimos recomendados por OWASP para Argon2id.
 */
export const POLITICA_CONTRASENA = {
  algoritmo: "argon2id",
  version: 19,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

/** true si el hash guardado no usa el algoritmo vigente o tiene parámetros más débiles. */
export function requiereRehash(hashGuardado: string, politica = POLITICA_CONTRASENA): boolean {
  const m = /^\$([a-z0-9-]+)\$v=(\d+)\$m=(\d+),t=(\d+),p=(\d+)\$/.exec(hashGuardado);
  if (!m) return true;
  const [, algoritmo, version, memoria, tiempo, hilos] = m;
  return (
    algoritmo !== politica.algoritmo ||
    Number(version) < politica.version ||
    Number(memoria) < politica.memoryCost ||
    Number(tiempo) < politica.timeCost ||
    Number(hilos) < politica.parallelism
  );
}
