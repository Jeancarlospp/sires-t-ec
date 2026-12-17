// Identidad real: Argon2id (CTL-01), bloqueo temporal y OTP con intentos (CTL-02), MFA del Ente
// (CTL-03), sesión en el servidor con cookie firmada (CTL-04), errores genéricos (CTL-05) y
// autorización con denegación por defecto (CTL-06). La firma del puerto no cambia.
import { hash, verify } from "@node-rs/argon2";
import { and, desc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { audit } from "@/lib/auditoria";
import { ErrorDominio } from "@/lib/contracts/errores";
import { EVENTOS } from "@/lib/contracts/eventos";
import { origenDe } from "@/lib/contracts/http";
import type { Permiso, Rol } from "@/lib/contracts/permisos";
import type { PuertoIdentidad, Sesion } from "@/lib/contracts/puertos";
import { OTP_DEMO } from "@/lib/contracts/seed";
import { db } from "@/lib/db";
import { enviarCodigo } from "./correo";
import {
  BLOQUEO_MS,
  debeBloquear,
  estaBloqueado,
  generarCodigo,
  hashCodigo,
  mismoHash,
  normalizarIdentificador,
  OTP_MAX_INTENTOS,
  OTP_VIGENCIA_MS,
  POLITICA_CONTRASENA,
  reautenticacionVigente,
  requiereRehash,
  SESION_PENDIENTE_MS,
  sesionVigente,
} from "./reglas";
import { codigosOtp, sesiones, usuarios } from "./schema";
import { COOKIE_SESION, firmarToken, leerCookie, VIDA_MAXIMA_MS, verificarToken } from "./token";

export { COOKIE_SESION } from "./token";

type Proposito = "login" | "reautenticar";

const noAutenticado = () => new ErrorDominio("NO_AUTENTICADO", "Se requiere iniciar sesión");
/** CTL-05: mismo mensaje si la cuenta no existe, está inactiva o la contraseña no coincide. */
const credencialesInvalidas = () =>
  new ErrorDominio("CREDENCIALES_INVALIDAS", "Usuario o contraseña incorrectos");

function secreto(): string {
  const valor = process.env.SESSION_SECRET ?? "";
  if (valor.length < 32) throw new Error("SESSION_SECRET ausente o demasiado corto");
  return valor;
}

/** El OTP de prueba solo existe con DEMO_MODE=true (R-08, CTL-18). */
function esOtpDePrueba(codigo: string): boolean {
  return process.env.DEMO_MODE === "true" && codigo === OTP_DEMO;
}

// Hash de relleno: si la cuenta no existe se verifica igual contra él, para que el tiempo de
// respuesta no delate qué cuentas existen (CTL-05).
let hashRelleno: Promise<string> | null = null;
function relleno(): Promise<string> {
  hashRelleno ??= hashContrasena("relleno-sin-cuenta-asociada");
  return hashRelleno;
}

// 2 = Argon2id en @node-rs/argon2 (enum const no exportable con isolatedModules).
const ARGON2ID = 2;

/** Hash con la política vigente (POLITICA_CONTRASENA en reglas.ts). */
export async function hashContrasena(contrasena: string): Promise<string> {
  return hash(contrasena, {
    algorithm: ARGON2ID,
    memoryCost: POLITICA_CONTRASENA.memoryCost,
    timeCost: POLITICA_CONTRASENA.timeCost,
    parallelism: POLITICA_CONTRASENA.parallelism,
  });
}

type FilaUsuario = typeof usuarios.$inferSelect;

async function buscarUsuario(identificador: string): Promise<FilaUsuario | null> {
  const id = normalizarIdentificador(identificador);
  if (!id || id.length > 64) return null;
  const [fila] = await db
    .select()
    .from(usuarios)
    .where(or(eq(usuarios.usuarioId, id), sql`lower(${usuarios.identificacion}) = ${id}`))
    .limit(1);
  return fila ?? null;
}

async function crearSesion(usuarioId: string, mfa: boolean, pendiente: boolean) {
  const ahora = Date.now();
  const expiraEn = new Date(ahora + (pendiente ? SESION_PENDIENTE_MS : VIDA_MAXIMA_MS));
  const [fila] = await db
    .insert(sesiones)
    // CTL-15: el ingreso no cuenta como reautenticación; firmar exige pedir un código aparte.
    .values({ usuarioId, mfa, expiraEn, reautenticadoEn: null })
    .returning();
  return { sesionId: fila.id, expiraEn, token: await firmarToken(fila.id, expiraEn) };
}

async function emitirCodigo(sesionId: string, correo: string, proposito: Proposito): Promise<void> {
  // Un código nuevo anula los anteriores del mismo propósito.
  await db
    .update(codigosOtp)
    .set({ usadoEn: new Date() })
    .where(and(eq(codigosOtp.sesionId, sesionId), eq(codigosOtp.proposito, proposito), isNull(codigosOtp.usadoEn)));
  const codigo = generarCodigo();
  await db.insert(codigosOtp).values({
    sesionId,
    proposito,
    hashCodigo: hashCodigo(sesionId, codigo, secreto()),
    expiraEn: new Date(Date.now() + OTP_VIGENCIA_MS),
  });
  await enviarCodigo(correo, codigo, proposito);
}

export interface ResultadoLogin {
  token: string;
  expiraEn: Date;
  mfaRequerido: boolean;
}

export async function iniciarSesion(
  identificador: string,
  contrasena: string,
  origen: string,
): Promise<ResultadoLogin> {
  const usuario = await buscarUsuario(identificador);

  if (usuario && estaBloqueado(usuario.bloqueadoHasta)) {
    await audit.emit({
      tipo: EVENTOS.LOGIN_FALLIDO, actorId: usuario.usuarioId, resultado: "rechazado", origen,
      datos: { motivo: "cuenta_bloqueada" },
    });
    throw new ErrorDominio("CUENTA_BLOQUEADA", "Cuenta bloqueada temporalmente. Inténtalo de nuevo en 15 minutos");
  }

  const valida = await verify(usuario?.hashContrasena ?? (await relleno()), contrasena).catch(() => false);

  if (!usuario || !valida || !usuario.activo) {
    if (usuario) {
      const [fila] = await db
        .update(usuarios)
        .set({ intentosFallidos: sql`${usuarios.intentosFallidos} + 1` })
        .where(eq(usuarios.usuarioId, usuario.usuarioId))
        .returning({ intentos: usuarios.intentosFallidos });
      if (debeBloquear(fila?.intentos ?? 0)) {
        await db
          .update(usuarios)
          .set({ intentosFallidos: 0, bloqueadoHasta: new Date(Date.now() + BLOQUEO_MS) })
          .where(eq(usuarios.usuarioId, usuario.usuarioId));
        await audit.emit({
          tipo: EVENTOS.CUENTA_BLOQUEADA, actorId: usuario.usuarioId, resultado: "rechazado", origen,
          datos: { minutos: BLOQUEO_MS / 60000 },
        });
      }
    }
    // El identificador escrito puede ser una cédula: no se guarda en la bitácora (CTL-22).
    await audit.emit({
      tipo: EVENTOS.LOGIN_FALLIDO, actorId: usuario?.usuarioId ?? null, resultado: "rechazado", origen,
      datos: { motivo: usuario ? "credenciales" : "cuenta_desconocida" },
    });
    throw credencialesInvalidas();
  }

  // Agilidad criptográfica: si el hash se calculó con una política anterior, se recalcula ahora
  // que tenemos la contraseña en claro, sin pedir nada al usuario (CTL-01).
  const nuevoHash = requiereRehash(usuario.hashContrasena) ? await hashContrasena(contrasena) : undefined;
  await db
    .update(usuarios)
    .set({ intentosFallidos: 0, bloqueadoHasta: null, ...(nuevoHash ? { hashContrasena: nuevoHash } : {}) })
    .where(eq(usuarios.usuarioId, usuario.usuarioId));

  const esEnte = usuario.rol === "ENTE";
  const sesion = await crearSesion(usuario.usuarioId, false, esEnte);
  if (esEnte) await emitirCodigo(sesion.sesionId, usuario.correo, "login");

  await audit.emit({
    tipo: EVENTOS.LOGIN, actorId: usuario.usuarioId, resultado: "ok", origen,
    datos: { mfaPendiente: esEnte },
  });
  return { token: sesion.token, expiraEn: sesion.expiraEn, mfaRequerido: esEnte };
}

interface SesionCargada {
  sesionId: string;
  usuario: FilaUsuario;
  sesion: typeof sesiones.$inferSelect;
}

async function cargarSesion(req: Request): Promise<SesionCargada> {
  const sesionId = await verificarToken(leerCookie(req, COOKIE_SESION));
  if (!sesionId) throw noAutenticado();
  const [fila] = await db
    .select({ sesion: sesiones, usuario: usuarios })
    .from(sesiones)
    .innerJoin(usuarios, eq(usuarios.usuarioId, sesiones.usuarioId))
    .where(eq(sesiones.id, sesionId))
    .limit(1);
  if (!fila || !fila.usuario.activo || !sesionVigente(fila.sesion, fila.usuario.rol as Rol)) {
    throw noAutenticado();
  }
  return { sesionId, usuario: fila.usuario, sesion: fila.sesion };
}

/** Verifica el código del segundo factor y entrega una sesión nueva con MFA (CTL-04: id nuevo). */
export async function verificarOtpIngreso(req: Request, codigo: string): Promise<ResultadoLogin> {
  const { sesionId, usuario, sesion } = await cargarSesion(req);
  if (usuario.rol !== "ENTE" || sesion.mfa) throw noAutenticado();
  await comprobarCodigo(sesionId, usuario.usuarioId, codigo, "login", origenDe(req));

  await db.update(sesiones).set({ revocadaEn: new Date() }).where(eq(sesiones.id, sesionId));
  const nueva = await crearSesion(usuario.usuarioId, true, false);
  return { token: nueva.token, expiraEn: nueva.expiraEn, mfaRequerido: false };
}

async function comprobarCodigo(
  sesionId: string,
  usuarioId: string,
  codigo: string,
  proposito: Proposito,
  origen: string,
): Promise<void> {
  if (esOtpDePrueba(codigo)) return;
  const [vigente] = await db
    .select()
    .from(codigosOtp)
    .where(and(
      eq(codigosOtp.sesionId, sesionId),
      eq(codigosOtp.proposito, proposito),
      isNull(codigosOtp.usadoEn),
      gt(codigosOtp.expiraEn, new Date()),
    ))
    .orderBy(desc(codigosOtp.creadoEn))
    .limit(1);

  const correcto = !!vigente && /^\d{6}$/.test(codigo) &&
    mismoHash(vigente.hashCodigo, hashCodigo(sesionId, codigo, secreto()));

  if (vigente && correcto) {
    // Solo se marca si nadie lo usó antes (dos envíos simultáneos del mismo código).
    const usado = await db
      .update(codigosOtp)
      .set({ usadoEn: new Date() })
      .where(and(eq(codigosOtp.id, vigente.id), isNull(codigosOtp.usadoEn)))
      .returning({ id: codigosOtp.id });
    if (usado.length === 1) return;
  }

  if (vigente) {
    const [fila] = await db
      .update(codigosOtp)
      .set({ intentos: sql`${codigosOtp.intentos} + 1` })
      .where(eq(codigosOtp.id, vigente.id))
      .returning({ intentos: codigosOtp.intentos });
    if ((fila?.intentos ?? OTP_MAX_INTENTOS) >= OTP_MAX_INTENTOS) {
      await db.update(codigosOtp).set({ usadoEn: new Date() }).where(eq(codigosOtp.id, vigente.id));
    }
  }
  await audit.emit({
    tipo: EVENTOS.OTP_FALLIDO, actorId: usuarioId, resultado: "rechazado", origen,
    datos: { proposito, vigente: !!vigente },
  });
  throw new ErrorDominio(
    "OTP_INVALIDO",
    vigente ? "El código no es válido" : "El código venció o se agotaron sus intentos. Solicita uno nuevo",
  );
}

/** CTL-15: sin código envía uno nuevo al correo; con código marca la reautenticación. */
export async function reautenticar(req: Request, codigo?: string): Promise<{ enviado: boolean }> {
  const s = await identidad.requireSession(req);
  if (s.rol !== "ENTE") throw new ErrorDominio("ACCESO_DENEGADO", "Solo el personal del Ente se reautentica");
  const { sesionId, usuario } = await cargarSesion(req);
  const origen = origenDe(req);
  if (!codigo) {
    await emitirCodigo(sesionId, usuario.correo, "reautenticar");
    return { enviado: true };
  }
  await comprobarCodigo(sesionId, usuario.usuarioId, codigo, "reautenticar", origen);
  await db.update(sesiones).set({ reautenticadoEn: new Date() }).where(eq(sesiones.id, sesionId));
  await audit.emit({ tipo: EVENTOS.REAUTENTICACION, actorId: usuario.usuarioId, resultado: "ok", origen });
  return { enviado: false };
}

/** Reenvía el código de ingreso a una sesión del Ente que aún no pasó el segundo factor. */
export async function reenviarCodigoIngreso(req: Request): Promise<void> {
  const { sesionId, usuario, sesion } = await cargarSesion(req);
  if (usuario.rol !== "ENTE" || sesion.mfa) throw noAutenticado();
  await emitirCodigo(sesionId, usuario.correo, "login");
}

export async function cerrarSesion(req: Request): Promise<void> {
  const sesionId = await verificarToken(leerCookie(req, COOKIE_SESION));
  if (!sesionId) return;
  const revocadas = await db
    .update(sesiones)
    .set({ revocadaEn: new Date() })
    .where(and(eq(sesiones.id, sesionId), isNull(sesiones.revocadaEn)))
    .returning({ usuarioId: sesiones.usuarioId });
  if (revocadas[0]) {
    await audit.emit({ tipo: EVENTOS.LOGOUT, actorId: revocadas[0].usuarioId, resultado: "ok", origen: origenDe(req) });
  }
}

export async function perfil(req: Request) {
  const s = await identidad.requireSession(req);
  const [u] = await db.select({ nombres: usuarios.nombres }).from(usuarios).where(eq(usuarios.usuarioId, s.usuarioId));
  return { usuarioId: s.usuarioId, rol: s.rol, permisos: s.permisos, mfa: s.mfa, nombres: u?.nombres ?? s.usuarioId };
}

export const identidad: PuertoIdentidad = {
  async requireSession(req: Request, permisos?: Permiso[]): Promise<Sesion> {
    const { sesionId, usuario, sesion } = await cargarSesion(req);
    const rol = usuario.rol as Rol;
    if (rol === "ENTE" && !sesion.mfa) {
      throw new ErrorDominio("MFA_REQUERIDO", "Ingresa el código de verificación para continuar");
    }
    const propios = usuario.permisos as Permiso[];
    if (permisos && permisos.some((p) => !propios.includes(p))) {
      await audit.emit({
        tipo: EVENTOS.ACCESO_DENEGADO, actorId: usuario.usuarioId, resultado: "rechazado", origen: origenDe(req),
        datos: { permisos },
      });
      throw new ErrorDominio("ACCESO_DENEGADO", "No tienes permiso para esta acción");
    }
    // RNF-05: la actividad renueva el plazo de inactividad (como mucho una escritura por minuto).
    if (Date.now() - sesion.ultimaActividad.getTime() > 60_000) {
      await db.update(sesiones).set({ ultimaActividad: new Date() }).where(eq(sesiones.id, sesionId));
    }
    return {
      usuarioId: usuario.usuarioId,
      rol,
      permisos: [...propios],
      mfa: sesion.mfa,
      reautenticadoEn: sesion.reautenticadoEn,
    };
  },

  reautenticacionVigente(s: Sesion): boolean {
    return reautenticacionVigente(s.reautenticadoEn);
  },
};
