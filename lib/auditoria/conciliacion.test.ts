import { test } from "node:test";
import assert from "node:assert/strict";
import { jsonCanonico, recalcularCadena, type DatosEvento } from "./cadena";
import { conciliar, TIPO, type EntradaConciliacion, type TipoDiferencia } from "./conciliacion";

const cambio = (tramiteId: string, a: string, actorId = "sistema"): DatosEvento => ({
  tramiteId,
  tipo: TIPO.CAMBIO_ESTADO,
  actorId,
  resultado: "ok",
  origen: "app",
  datos: jsonCanonico({ a }),
  creadoEn: "2026-12-16T17:00:00.000Z",
});
const firma = (tramiteId: string, actorId: string): DatosEvento => ({
  ...cambio(tramiteId, "x", actorId),
  tipo: TIPO.TITULO_FIRMADO,
  datos: "{}",
});

/** Un título que siguió todo el proceso: aprobado por uno, firmado por otro, registrado y entregado. */
function escenarioLimpio(): EntradaConciliacion {
  return {
    tramites: [{ tramiteId: "T1", estado: "FINALIZADA", aprobadoPor: "verificador1" }],
    titulos: [{ tramiteId: "T1", numeroTitulo: "TIT-2026-000001", firmadoPor: "firmante1", entregado: true }],
    registros: [{ tramiteId: "T1", numeroRegistro: "SNIESE-SIM-1" }],
    eventos: recalcularCadena([
      cambio("T1", "ENVIADA", "est.ana"),
      cambio("T1", "EN_VERIFICACION", "verificador1"),
      cambio("T1", "APROBADA", "verificador1"),
      firma("T1", "firmante1"),
      cambio("T1", "TITULO_EMITIDO", "firmante1"),
      cambio("T1", "REMITIDA_SNIESE", "registro1"),
      cambio("T1", "REGISTRADA", "registro1"),
      cambio("T1", "LISTA_PARA_ENTREGA", "registro1"),
      cambio("T1", "ENTREGADA", "registro1"),
      cambio("T1", "FINALIZADA", "est.ana"),
    ]),
  };
}

const tipos = (entrada: EntradaConciliacion): TipoDiferencia[] => conciliar(entrada).map((d) => d.tipo).sort();

test("un título que siguió el proceso no tiene diferencias", () => {
  assert.deepEqual(conciliar(escenarioLimpio()), []);
});

test("el título huérfano del seed: firmado sin aprobación ni eventos", () => {
  const e = escenarioLimpio();
  e.tramites.push({ tramiteId: "T9", estado: "ENVIADA", aprobadoPor: null });
  e.titulos.push({ tramiteId: "T9", numeroTitulo: "TIT-2026-000002", firmadoPor: "firmante1", entregado: false });
  e.eventos = recalcularCadena([...e.eventos, cambio("T9", "ENVIADA", "est.gaby")]);
  assert.deepEqual(tipos(e), ["FIRMA_SIN_EVENTO", "TITULO_SIN_APROBACION"]);
});

test("detecta que la misma persona aprobó y firmó", () => {
  const e = escenarioLimpio();
  e.titulos[0].firmadoPor = "verificador1";
  e.eventos = recalcularCadena(e.eventos.map((ev) => (ev.tipo === TIPO.TITULO_FIRMADO ? { ...ev, actorId: "verificador1" } : ev)));
  assert.deepEqual(tipos(e), ["APROBO_Y_FIRMO_LA_MISMA_PERSONA"]);
});

test("detecta columnas cambiadas en la base que no coinciden con la bitácora", () => {
  const e = escenarioLimpio();
  e.tramites[0].aprobadoPor = "otro";
  e.titulos[0].firmadoPor = "otro_firmante";
  assert.deepEqual(tipos(e), ["APROBADOR_NO_COINCIDE", "FIRMANTE_NO_COINCIDE"]);
});

test("detecta entrega sin registro en el SNIESE", () => {
  const e = escenarioLimpio();
  e.registros = [];
  assert.deepEqual(tipos(e), ["ENTREGADO_SIN_REGISTRO"]);
});

test("detecta estados cambiados directamente en la base", () => {
  const e = escenarioLimpio();
  e.tramites[0].estado = "ENTREGADA";
  e.tramites.push({ tramiteId: "T2", estado: "APROBADA", aprobadoPor: null });
  assert.deepEqual(tipos(e), ["ESTADO_NO_COINCIDE", "ESTADO_SIN_EVENTO"]);
});

test("detecta números duplicados, saltos y títulos sin trámite", () => {
  const e = escenarioLimpio();
  e.titulos.push(
    { tramiteId: "T1", numeroTitulo: "TIT-2026-000001", firmadoPor: null, entregado: false },
    { tramiteId: "TX", numeroTitulo: "TIT-2026-000004", firmadoPor: null, entregado: false },
  );
  assert.deepEqual(tipos(e), ["NUMERO_DUPLICADO", "NUMERO_FALTANTE", "NUMERO_FALTANTE", "TITULO_SIN_TRAMITE"]);
});

test("ignora eventos rechazados: un intento de aprobar que falló no cuenta como aprobación", () => {
  const e = escenarioLimpio();
  e.eventos = recalcularCadena(
    e.eventos.map((ev) =>
      ev.tipo === TIPO.CAMBIO_ESTADO && ev.datos.includes("APROBADA") ? { ...ev, resultado: "rechazado" as const } : ev,
    ),
  );
  assert.ok(tipos(e).includes("TITULO_SIN_APROBACION"));
});
