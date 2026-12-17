// Avisos contra la base; el correo se comprueba solo si Mailpit está configurado.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { POST } from "@/app/api/notificaciones/leidas/route";
import { GET } from "@/app/api/notificaciones/route";
import type { Notificacion } from "@/lib/api/tipos";
import { ErrorDominio } from "@/lib/contracts/errores";
import type { Sesion } from "@/lib/contracts/puertos";
import { ESTUDIANTES } from "@/lib/contracts/seed";
import { sql } from "@/lib/db";
import { identidad } from "@/lib/identidad";
import { notificaciones } from "./index";

test("notificaciones con PostgreSQL", {
  skip: !process.env.DATABASE_URL && "Requiere DATABASE_URL y la base sembrada",
}, async (t) => {
  const tramiteId = randomUUID();
  // Destinatario sin avisos en el seed: marcar como leídos no toca datos de otra prueba.
  const hugo = ESTUDIANTES.find((e) => e.usuarioId === "est.hugo")!;
  t.after(async () => {
    await sql`delete from notificaciones.aviso where tramite_id = ${tramiteId}`;
    await sql.end();
  });

  let usuario: string | null = null;
  t.mock.method(identidad, "requireSession", async (): Promise<Sesion> => {
    if (!usuario) throw new ErrorDominio("NO_AUTENTICADO", "Se requiere iniciar sesión");
    return { usuarioId: usuario, rol: "ESTUDIANTE", permisos: [], mfa: false, reautenticadoEn: null };
  });
  const url = "http://localhost/api/notificaciones?usuarioId=est.hugo";
  const avisosDe = async (u: string): Promise<Notificacion[]> => {
    usuario = u;
    const lista: Notificacion[] = await (await GET(new Request(url))).json();
    return lista.filter((n) => n.tramiteId === tramiteId);
  };
  const marcarComo = async (u: string | null) => {
    usuario = u;
    return POST(new Request(url, { method: "POST" }));
  };

  await t.test("el aviso llega solo a su destinatario y solo él lo marca como leído", async () => {
    await notificaciones.enviar({ usuarioId: hugo.usuarioId, tipo: "tramite.aprobado", tramiteId });
    const [aviso] = await avisosDe(hugo.usuarioId);
    assert.equal(aviso.tipo, "estado.APROBADA");
    assert.equal(aviso.leida, false);
    assert.deepEqual(Object.keys(aviso).sort(), ["creadaEn", "id", "leida", "tipo", "tramiteId"]);
    assert.equal((await avisosDe("est.gaby")).length, 0);

    await marcarComo("est.gaby");
    assert.equal((await avisosDe(hugo.usuarioId))[0].leida, false);
    await marcarComo(hugo.usuarioId);
    assert.equal((await avisosDe(hugo.usuarioId))[0].leida, true);
    assert.equal((await marcarComo(null)).status, 401);
    assert.equal((await GET(new Request(url))).status, 401);
  });

  await t.test("el correo no lleva datos personales ni adjuntos (RF-26)", {
    skip: !(process.env.SMTP_URL && process.env.MAILPIT_API) && "Requiere Mailpit",
  }, async () => {
    const api = process.env.MAILPIT_API;
    const { messages } = await (await fetch(`${api}/api/v1/search?query=${tramiteId}`)).json();
    assert.equal(messages.length, 1);
    const mensaje = await (await fetch(`${api}/api/v1/message/${messages[0].ID}`)).json();
    assert.deepEqual(mensaje.To.map((d: { Address: string }) => d.Address), [hugo.correo]);
    assert.equal(mensaje.Attachments.length, 0);
    for (const dato of [hugo.cedula, hugo.nombres, hugo.apellidos, hugo.estudianteId]) {
      assert.ok(!(mensaje.Subject + mensaje.Text).includes(dato));
    }
    const [{ enviado }] = await sql`
      select correo_enviado_en is not null as enviado from notificaciones.aviso
      where tramite_id = ${tramiteId}`;
    assert.equal(enviado, true);
  });

  await t.test("si el correo falla, el aviso queda guardado y no se lanza un error", async () => {
    const smtp = process.env.SMTP_URL;
    const original = console.error;
    const registros: string[] = [];
    console.error = (...a: unknown[]) => void registros.push(a.join(" "));
    process.env.SMTP_URL = "smtp://127.0.0.1:1";
    try {
      await notificaciones.enviar({ usuarioId: hugo.usuarioId, tipo: "tramite.cerrar", tramiteId });
      // Datos inválidos: tampoco lanza ni escribe el valor recibido (CTL-22).
      await notificaciones.enviar({ usuarioId: hugo.usuarioId, tipo: "1701234567", tramiteId });
    } finally {
      console.error = original;
      if (smtp === undefined) delete process.env.SMTP_URL;
      else process.env.SMTP_URL = smtp;
    }
    const avisos = await avisosDe(hugo.usuarioId);
    assert.ok(avisos.some((n) => n.tipo === "estado.CERRADA"));
    assert.equal(registros.length, 2);
    assert.ok(registros.every((r) => !/\d{10}|@/.test(r)));
  });
});
