import { test } from "node:test";
import assert from "node:assert/strict";
import { EVENTOS } from "@/lib/contracts/eventos";
import { TRAMITES_INICIALES } from "@/lib/contracts/seed";
import { puedeTransicionar, type EstadoTramite } from "@/lib/contracts/tramite";
import { recalcularCadena, verificarCadena } from "./cadena";
import { conciliar } from "./conciliacion";
import { historialInicial } from "./historial";

const cambios = (tramiteId: string) =>
  historialInicial()
    .filter((e) => e.tramiteId === tramiteId && e.tipo === EVENTOS.ESTADO_CAMBIADO)
    .map((e) => JSON.parse(e.datos) as { de: EstadoTramite | null; a: EstadoTramite });

test("todas las transiciones del historial son válidas", () => {
  for (const t of TRAMITES_INICIALES) {
    const lista = cambios(t.id);
    assert.ok(lista.length > 0, `${t.usuarioId} no tiene historial`);
    assert.equal(lista[0].de, null);
    for (let i = 1; i < lista.length; i++) {
      assert.equal(lista[i].de, lista[i - 1].a);
      assert.ok(puedeTransicionar(lista[i].de!, lista[i].a), `${lista[i].de} -> ${lista[i].a}`);
    }
  }
});

test("el último estado de la bitácora coincide con el de los trámites iniciales", () => {
  const cadena = recalcularCadena(historialInicial());
  assert.equal(verificarCadena(cadena).integra, true);
  for (const t of TRAMITES_INICIALES) {
    const ultimo = cadena.filter((e) => e.tramiteId === t.id && e.tipo === EVENTOS.ESTADO_CAMBIADO).at(-1);
    assert.equal((JSON.parse(ultimo!.datos) as { a: string }).a, t.estado, t.usuarioId);
  }
});

test("las fechas son crecientes y de noviembre de 2026", () => {
  const fechas = historialInicial().map((e) => e.creadoEn);
  assert.deepEqual([...fechas].sort(), fechas);
  assert.ok(fechas.every((f) => f.startsWith("2026-11-")));
});

test("la conciliación del seed solo marca el título huérfano de hugo", () => {
  const hugo = TRAMITES_INICIALES.find((t) => t.usuarioId === "est.hugo")!;
  const fabian = TRAMITES_INICIALES.find((t) => t.usuarioId === "est.fabian")!;
  const diferencias = conciliar({
    tramites: TRAMITES_INICIALES.map((t) => ({ tramiteId: t.id, estado: t.estado, aprobadoPor: t.aprobadoPor })),
    titulos: [
      { tramiteId: fabian.id, numeroTitulo: "TIT-2026-000001", firmadoPor: "firmante1", entregado: false },
      { tramiteId: hugo.id, numeroTitulo: "TIT-2026-000002", firmadoPor: "firmante1", entregado: false },
    ],
    registros: [],
    eventos: recalcularCadena(historialInicial()),
  });
  assert.deepEqual(
    diferencias.map((d) => [d.tipo, d.tramiteId]).sort(),
    [
      ["FIRMA_SIN_EVENTO", hugo.id],
      ["TITULO_SIN_APROBACION", hugo.id],
    ],
  );
});
