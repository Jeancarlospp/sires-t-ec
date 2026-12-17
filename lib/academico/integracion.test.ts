// Puerto y ruta contra la base sembrada. Sin DATABASE_URL se omite (`pnpm test` sin base).
import assert from "node:assert/strict";
import { test } from "node:test";
import { GET } from "@/app/api/academico/mis-carreras/route";
import { ErrorDominio } from "@/lib/contracts/errores";
import type { Sesion } from "@/lib/contracts/puertos";
import { ESTUDIANTES } from "@/lib/contracts/seed";
import { sql } from "@/lib/db";
import { identidad } from "@/lib/identidad";
import { academico } from "./index";

const codigo = (c: string) => (e: unknown) => e instanceof ErrorDominio && e.codigo === c;

test("sistema académico con PostgreSQL", {
  skip: !process.env.DATABASE_URL && "Requiere DATABASE_URL y la base sembrada",
}, async (t) => {
  t.after(() => sql.end());

  await t.test("el puerto devuelve a cada estudiante con sus datos", async () => {
    for (const e of ESTUDIANTES) {
      assert.deepEqual(await academico.estudiante(e.usuarioId), {
        estudianteId: e.estudianteId, usuarioId: e.usuarioId, cedula: e.cedula, nombres: e.nombres,
        apellidos: e.apellidos, correo: e.correo, carreras: [e.carreraId],
      });
      const requisitos = await academico.requisitos(e.estudianteId, e.carreraId);
      assert.deepEqual(requisitos.pendientes, e.pendientes);
    }
  });

  await t.test("el acta trae notas y horas, y se niega si faltan requisitos (RN-01, RN-03)", async () => {
    const acta = await academico.datosActa("E-0001", "SIS");
    assert.equal(acta.promedio, 9);
    assert.equal(acta.fechaGrado, "2026-11-20");
    assert.equal(acta.calificaciones.length, 5);
    assert.equal(acta.calificaciones[0].asignatura, "Programación");
    assert.deepEqual(acta.practicas.map((p) => p.horas), [400, 96]);
    await assert.rejects(academico.datosActa("E-0002", "SIS"), codigo("REQUISITOS_INCUMPLIDOS"));
    await assert.rejects(academico.datosActa("E-0001", "ADM"), codigo("RECURSO_NO_ENCONTRADO"));
    await assert.rejects(academico.estudiante("verificador1"), codigo("RECURSO_NO_ENCONTRADO"));
    assert.equal((await academico.requisitos("E-0001", "ADM")).cumple, false);
  });

  await t.test("la base no guarda datos personales en claro (RNF-02)", async () => {
    const filas = JSON.stringify(await sql`select * from academico.estudiante`);
    for (const e of ESTUDIANTES) {
      for (const valor of [e.cedula, e.nombres, e.apellidos, e.correo]) assert.ok(!filas.includes(valor));
    }
  });

  await t.test("la ruta solo entrega los datos propios (RF-02)", async () => {
    // Sesión simulada: aquí se prueba la ruta; el ingreso se prueba en lib/identidad.
    let sesion: Sesion | null = null;
    t.mock.method(identidad, "requireSession", async () => {
      if (!sesion) throw new ErrorDominio("NO_AUTENTICADO", "Se requiere iniciar sesión");
      return sesion;
    });
    const pedir = () =>
      GET(new Request("http://localhost/api/academico/mis-carreras?usuarioId=est.ana&estudianteId=E-0001"));

    assert.equal((await pedir()).status, 401);
    sesion = { usuarioId: "verificador1", rol: "ENTE", permisos: ["verificar"], mfa: true, reautenticadoEn: null };
    assert.equal((await pedir()).status, 403);
    sesion = { usuarioId: "est.bruno", rol: "ESTUDIANTE", permisos: [], mfa: false, reautenticadoEn: null };
    const res = await pedir();
    assert.equal(res.status, 200);
    assert.match(res.headers.get("cache-control") ?? "", /no-store/);
    const cuerpo = await res.json();
    assert.equal(cuerpo.estudiante.estudianteId, "E-0002");
    assert.equal(cuerpo.carreras.length, 1);
    assert.equal(cuerpo.carreras[0].cumple, false);
  });
});
