// Contrato congelado: fecha de hoy, ajustable para la demo con DEMO_FECHA (YYYY-MM-DD).

export function hoy(): Date {
  const demo = process.env.DEMO_FECHA;
  if (demo && /^\d{4}-\d{2}-\d{2}$/.test(demo)) {
    const [anio, mes, dia] = demo.split("-").map(Number);
    const ahora = new Date();
    const fecha = new Date(
      anio, mes - 1, dia,
      ahora.getHours(), ahora.getMinutes(), ahora.getSeconds(), ahora.getMilliseconds(),
    );
    if (!Number.isNaN(fecha.getTime())) return fecha;
  }
  return new Date();
}
