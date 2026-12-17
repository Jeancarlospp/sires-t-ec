import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { CARRERAS, ESTUDIANTES } from "@/lib/contracts/seed";
import { reiniciarClaveParaPruebas } from "@/lib/cripto";
import { CARRERAS_DEMO, EXPEDIENTES_DEMO } from "./datos";
import { cifrarPersonales, descifrarPersonales } from "./personales";
import { evaluarRequisitos, promedioDe } from "./reglas";

const ana = EXPEDIENTES_DEMO.find((e) => e.estudiante.usuarioId === "est.ana")!;

test("los requisitos calculados coinciden con los que anuncia el seed compartido", () => {
  assert.equal(CARRERAS_DEMO.length, CARRERAS.length);
  for (const e of ESTUDIANTES) {
    const expediente = EXPEDIENTES_DEMO.find((x) => x.estudiante.usuarioId === e.usuarioId)!;
    const requisitos = evaluarRequisitos(expediente);
    assert.deepEqual(requisitos.pendientes, e.pendientes, e.usuarioId);
    assert.equal(requisitos.cumple, e.pendientes.length === 0);
  }
});

test("una nota baja, una asignatura sin nota o la falta de horas impiden cumplir (RN-01)", () => {
  const [primera, ...resto] = ana.calificaciones;
  const casos = [
    { ...ana, calificaciones: [{ ...primera, nota: 6.99 }, ...resto] },
    { ...ana, calificaciones: resto },
    { ...ana, horasPracticas: 399 },
    { ...ana, horasServicio: 95 },
    { ...ana, fechaGrado: null },
    { ...ana, calificaciones: [], carrera: { ...ana.carrera, asignaturas: [] } },
  ];
  for (const caso of casos) {
    const r = evaluarRequisitos(caso);
    assert.equal(r.cumple, false);
    assert.equal(r.pendientes.length, 1);
  }
  const justo = { ...ana, calificaciones: [{ ...primera, nota: 7 }, ...resto] };
  assert.equal(evaluarRequisitos(justo).cumple, true);
});

test("el promedio se redondea a dos decimales", () => {
  const notas = (...n: number[]) => n.map((nota, i) => ({ asignatura: String(i), nota }));
  assert.equal(promedioDe(notas(9.2, 8.8, 8.5, 9.4, 9.1)), 9);
  assert.equal(promedioDe(notas(7, 7, 8)), 7.33);
  assert.equal(promedioDe([]), 0);
});

test("los datos personales van cifrados y atados a su titular (RNF-02)", () => {
  const anterior = process.env.ARCHIVOS_KEY;
  process.env.ARCHIVOS_KEY = randomBytes(32).toString("base64");
  reiniciarClaveParaPruebas();
  try {
    const { cedula, nombres, apellidos, correo } = ana.estudiante;
    const datos = { cedula, nombres, apellidos, correo };
    const cifrado = cifrarPersonales("E-0001", datos);
    const crudo = Buffer.from(cifrado, "base64").toString("utf8");
    for (const valor of Object.values(datos)) assert.ok(!crudo.includes(valor));
    assert.deepEqual(descifrarPersonales("E-0001", cifrado), datos);

    // Copiar la fila de otra persona o alterar un byte se detecta, y el error no revela datos.
    assert.throws(
      () => descifrarPersonales("E-0002", cifrado),
      (e: Error) => !e.message.includes(cedula),
    );
    const alterado = Buffer.from(cifrado, "base64");
    alterado[alterado.length - 1] ^= 1;
    assert.throws(() => descifrarPersonales("E-0001", alterado.toString("base64")));
    assert.throws(() => cifrarPersonales("E-0001", { ...datos, cedula: "1701234568" }));
  } finally {
    if (anterior === undefined) delete process.env.ARCHIVOS_KEY;
    else process.env.ARCHIVOS_KEY = anterior;
    reiniciarClaveParaPruebas();
  }
});
