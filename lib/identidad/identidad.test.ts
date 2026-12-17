// Pruebas de identidad: reglas puras y flujos completos contra PostgreSQL (CTL-01 a CTL-06, CTL-15).
// Cada prueba de base usa cuentas propias con nombre aleatorio y las borra al final, para no
// interferir con otras pruebas que corren en paralelo sobre la misma base.
process.env.SESSION_SECRET ??= "secreto-solo-para-pruebas-de-identidad-0123456789";
process.env.DEMO_MODE = "false";
delete process.env.SMTP_URL;

import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { GET as me } from "@/app/api/auth/me/route";
import { POST as otp } from "@/app/api/auth/otp/route";
import { POST as reautenticar } from "@/app/api/auth/reautenticar/route";
import { db, sql } from "@/lib/db";
import { hashContrasena, identidad } from "./index";
import {
  debeBloquear,
  estaBloqueado,
  generarCodigo,
  hashCodigo,
  mismoHash,
  POLITICA_CONTRASENA,
  reautenticacionVigente,
  requiereRehash,
  sesionVigente,
} from "./reglas";
import { codigosOtp, sesiones, usuarios } from "./schema";
import { cookieSesion, firmarToken, verificarToken } from "./token";

// ---------- Reglas puras ----------

test("el bloqueo empieza en el quinto fallo y es temporal (CTL-02)", () => {
  assert.equal(debeBloquear(4), false);
  assert.equal(debeBloquear(5), true);
  const ahora = new Date("2026-12-16T10:00:00Z");
  assert.equal(estaBloqueado(new Date("2026-12-16T10:14:59Z"), ahora), true);
  assert.equal(estaBloqueado(new Date("2026-12-16T09:59:59Z"), ahora), false);
  assert.equal(estaBloqueado(null, ahora), false);
});

test("la sesión del Ente vence a los 15 minutos sin actividad y la del estudiante a los 30 (RNF-05)", () => {
  const ahora = new Date("2026-12-16T10:00:00Z");
  const base = { expiraEn: new Date("2026-12-16T18:00:00Z"), revocadaEn: null };
  const hace = (min: number) => new Date(ahora.getTime() - min * 60_000);
  assert.equal(sesionVigente({ ...base, ultimaActividad: hace(14) }, "ENTE", ahora), true);
  assert.equal(sesionVigente({ ...base, ultimaActividad: hace(16) }, "ENTE", ahora), false);
  assert.equal(sesionVigente({ ...base, ultimaActividad: hace(16) }, "ESTUDIANTE", ahora), true);
  assert.equal(sesionVigente({ ...base, ultimaActividad: hace(1), revocadaEn: hace(0) }, "ESTUDIANTE", ahora), false);
  assert.equal(sesionVigente({ ...base, expiraEn: hace(1), ultimaActividad: hace(0) }, "ESTUDIANTE", ahora), false);
});

test("la reautenticación vale 5 minutos (CTL-15)", () => {
  const ahora = new Date("2026-12-16T10:00:00Z");
  assert.equal(reautenticacionVigente(new Date(ahora.getTime() - 299_000), ahora), true);
  assert.equal(reautenticacionVigente(new Date(ahora.getTime() - 301_000), ahora), false);
  assert.equal(reautenticacionVigente(null, ahora), false);
});

test("los códigos tienen 6 dígitos y su hash depende de la sesión", () => {
  for (let i = 0; i < 50; i++) assert.match(generarCodigo(), /^\d{6}$/);
  const a = hashCodigo("s1", "123456", "k");
  assert.equal(mismoHash(a, hashCodigo("s1", "123456", "k")), true);
  assert.equal(mismoHash(a, hashCodigo("s2", "123456", "k")), false);
  assert.equal(mismoHash(a, ""), false);
});

test("un token alterado o firmado con otro secreto no se acepta (CTL-04)", async () => {
  const id = randomUUID();
  const token = await firmarToken(id, new Date(Date.now() + 60_000));
  assert.equal(await verificarToken(token), id);
  const [h, p, s] = token.split(".");
  assert.equal(await verificarToken(`${h}.${p}.${s.slice(0, -2)}xx`), null);
  assert.equal(await verificarToken(`${h}.${Buffer.from(JSON.stringify({ sub: randomUUID() })).toString("base64url")}.${s}`), null);
  assert.equal(await verificarToken(await firmarToken(id, new Date(Date.now() - 1000))), null);
  assert.equal(await verificarToken(""), null);
  assert.match(cookieSesion(token, new Date(Date.now() + 60_000)), /HttpOnly; SameSite=Lax/);
});

test("un hash con algoritmo o parámetros anteriores se marca para recalcular (agilidad criptográfica)", () => {
  const { memoryCost: m, timeCost: t, parallelism: p } = POLITICA_CONTRASENA;
  assert.equal(requiereRehash(`$argon2id$v=19$m=${m},t=${t},p=${p}$c2FsdA$aGFzaA`), false);
  assert.equal(requiereRehash(`$argon2id$v=19$m=4096,t=3,p=1$c2FsdA$aGFzaA`), true);
  assert.equal(requiereRehash(`$argon2i$v=19$m=${m},t=${t},p=${p}$c2FsdA$aGFzaA`), true);
  assert.equal(requiereRehash("$2b$10$hashbcryptantiguo"), true);
});

// ---------- Flujos con base ----------

const sufijo = randomUUID().slice(0, 8);
const EST = `prueba.est.${sufijo}`;
const ENTE = `prueba.ente.${sufijo}`;
const CLAVE = "Clave-de-prueba-2026";

function peticion(cuerpo?: unknown, cookie?: string) {
  return new Request("http://localhost/prueba", {
    method: cuerpo === undefined ? "GET" : "POST",
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
}
function cookieDe(res: Response): string {
  const valor = res.headers.get("set-cookie") ?? "";
  return valor.split(";")[0];
}
async function codigo(res: Response) {
  return ((await res.json()) as { error?: { codigo: string } }).error?.codigo;
}

test("flujos de identidad con PostgreSQL", async (t) => {
  t.after(async () => {
    const ids = [EST, ENTE];
    const ses = await db.select({ id: sesiones.id }).from(sesiones).where(inArray(sesiones.usuarioId, ids));
    if (ses.length) await db.delete(codigosOtp).where(inArray(codigosOtp.sesionId, ses.map((s) => s.id)));
    await db.delete(sesiones).where(inArray(sesiones.usuarioId, ids));
    await db.delete(usuarios).where(inArray(usuarios.usuarioId, ids));
    await sql.end();
  });

  await db.insert(usuarios).values([
    { usuarioId: EST, rol: "ESTUDIANTE", identificacion: `id-${sufijo}`, nombres: "Prueba", correo: "est@prueba.test", hashContrasena: await hashContrasena(CLAVE), permisos: [] },
    { usuarioId: ENTE, rol: "ENTE", identificacion: null, nombres: "Prueba Ente", correo: "ente@prueba.test", hashContrasena: await hashContrasena(CLAVE), permisos: ["verificar"] },
  ]);

  await t.test("la contraseña se guarda con Argon2id y sal única (CTL-01)", async () => {
    const filas = await db.select({ h: usuarios.hashContrasena }).from(usuarios).where(inArray(usuarios.usuarioId, [EST, ENTE]));
    assert.ok(filas.every((f) => f.h.startsWith("$argon2id$") && !requiereRehash(f.h)));
    assert.notEqual(filas[0].h, filas[1].h);
  });

  await t.test("al ingresar, un hash con la política anterior se migra solo (agilidad criptográfica)", async () => {
    const { hash } = await import("@node-rs/argon2");
    const viejo = await hash(CLAVE, { memoryCost: 4096, timeCost: 3, parallelism: 1 });
    await db.update(usuarios).set({ hashContrasena: viejo }).where(eq(usuarios.usuarioId, EST));
    assert.equal((await login(peticion({ usuario: EST, contrasena: CLAVE }))).status, 200);
    const [fila] = await db.select({ h: usuarios.hashContrasena }).from(usuarios).where(eq(usuarios.usuarioId, EST));
    assert.notEqual(fila.h, viejo);
    assert.equal(requiereRehash(fila.h), false);
  });

  await t.test("mismo error si la cuenta no existe o la contraseña es incorrecta (CTL-05)", async () => {
    const a = await login(peticion({ usuario: EST, contrasena: "incorrecta" }));
    const b = await login(peticion({ usuario: `no.existe.${sufijo}`, contrasena: "incorrecta" }));
    assert.equal(a.status, 401);
    assert.equal(b.status, 401);
    assert.deepEqual(await a.json(), await b.json());
    await db.update(usuarios).set({ intentosFallidos: 0 }).where(eq(usuarios.usuarioId, EST));
  });

  let cookieEst = "";
  await t.test("el estudiante entra con contraseña y la sesión es nueva en cada ingreso", async () => {
    const r1 = await login(peticion({ usuario: EST, contrasena: CLAVE }));
    assert.equal(r1.status, 200);
    assert.deepEqual(await r1.json(), { mfaRequerido: false });
    cookieEst = cookieDe(r1);
    const r2 = await login(peticion({ usuario: EST, contrasena: CLAVE }));
    assert.notEqual(cookieDe(r2), cookieEst);
    const yo = await me(peticion(undefined, cookieEst));
    assert.equal(yo.status, 200);
    assert.equal(((await yo.json()) as { rol: string }).rol, "ESTUDIANTE");
  });

  await t.test("al salir la sesión queda revocada aunque se reutilice la cookie (CTL-04)", async () => {
    const r = await logout(peticion({}, cookieEst));
    assert.equal(r.status, 204);
    assert.match(r.headers.get("set-cookie") ?? "", /Max-Age=0/);
    const despues = await me(peticion(undefined, cookieEst));
    assert.equal(despues.status, 401);
  });

  await t.test("el sexto intento se rechaza aunque la contraseña sea correcta (CTL-02)", async () => {
    for (let i = 0; i < 5; i++) {
      assert.equal((await login(peticion({ usuario: EST, contrasena: "mala" }))).status, 401);
    }
    const sexto = await login(peticion({ usuario: EST, contrasena: CLAVE }));
    assert.equal(sexto.status, 423);
    assert.equal(await codigo(sexto), "CUENTA_BLOQUEADA");
    await db.update(usuarios).set({ bloqueadoHasta: new Date(Date.now() - 1000) }).where(eq(usuarios.usuarioId, EST));
    assert.equal((await login(peticion({ usuario: EST, contrasena: CLAVE }))).status, 200);
  });

  await t.test("el Ente sin segundo factor no pasa de la puerta (CTL-03)", async () => {
    const r = await login(peticion({ usuario: ENTE, contrasena: CLAVE }));
    assert.deepEqual(await r.json(), { mfaRequerido: true });
    const pendiente = cookieDe(r);
    await assert.rejects(identidad.requireSession(peticion(undefined, pendiente)), { codigo: "MFA_REQUERIDO" });
  });

  await t.test("el OTP admite 3 intentos y el OTP de prueba no sirve sin DEMO_MODE (CTL-02, R-08)", async () => {
    const r = await login(peticion({ usuario: ENTE, contrasena: CLAVE }));
    const pendiente = cookieDe(r);
    assert.equal(await codigo(await otp(peticion({ otp: "123456" }, pendiente))), "OTP_INVALIDO");
    assert.equal(await codigo(await otp(peticion({ otp: "000001" }, pendiente))), "OTP_INVALIDO");
    assert.equal(await codigo(await otp(peticion({ otp: "000002" }, pendiente))), "OTP_INVALIDO");
    // Tras 3 fallos el código queda anulado: hay que pedir uno nuevo.
    const tras = await otp(peticion({ otp: "000003" }, pendiente));
    const cuerpo = (await tras.json()) as { error: { codigo: string; mensaje: string } };
    assert.equal(cuerpo.error.codigo, "OTP_INVALIDO");
    assert.match(cuerpo.error.mensaje, /venció|agotaron/);
  });

  await t.test("con el código correcto se entrega una sesión nueva con MFA y se puede reautenticar (CTL-04, CTL-15)", async () => {
    const r = await login(peticion({ usuario: ENTE, contrasena: CLAVE }));
    const pendiente = cookieDe(r);
    const idPendiente = await verificarToken(pendiente.split("=")[1]);
    assert.ok(idPendiente);
    // Se reemplaza el código enviado por uno conocido (el correo no se lee en la prueba).
    await db.update(codigosOtp)
      .set({ hashCodigo: hashCodigo(idPendiente, "654321", process.env.SESSION_SECRET!) })
      .where(eq(codigosOtp.sesionId, idPendiente));
    const ok = await otp(peticion({ otp: "654321" }, pendiente));
    assert.equal(ok.status, 200);
    const completa = cookieDe(ok);
    assert.notEqual(completa, pendiente);
    // La sesión pendiente ya no sirve para nada.
    assert.equal((await me(peticion(undefined, pendiente))).status, 401);
    const sesion = await identidad.requireSession(peticion(undefined, completa), ["verificar"]);
    assert.equal(sesion.mfa, true);
    // El ingreso no habilita la firma: hace falta reautenticarse aparte (CTL-15).
    assert.equal(identidad.reautenticacionVigente(sesion), false);
    await assert.rejects(identidad.requireSession(peticion(undefined, completa), ["emitir"]), { codigo: "ACCESO_DENEGADO" });

    // Reautenticación: sin código envía uno; con un código incorrecto se rechaza.
    const envio = await reautenticar(peticion({}, completa));
    assert.deepEqual(await envio.json(), { enviado: true });
    assert.equal(await codigo(await reautenticar(peticion({ otp: "111111" }, completa))), "OTP_INVALIDO");
  });

  await t.test("una sesión inactiva por más del plazo deja de servir (RNF-05)", async () => {
    const r = await login(peticion({ usuario: EST, contrasena: CLAVE }));
    const c = cookieDe(r);
    const id = await verificarToken(c.split("=")[1]);
    await db.update(sesiones).set({ ultimaActividad: new Date(Date.now() - 31 * 60_000) }).where(eq(sesiones.id, id!));
    assert.equal((await me(peticion(undefined, c))).status, 401);
  });
});
