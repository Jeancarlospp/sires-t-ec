// Reglas puras del registro en el SNIESE. Se prueban en sniese.test.ts.

export const MODOS = ["registrar", "observar", "caido"] as const;
export type ModoSimulador = (typeof MODOS)[number];

export const INSTITUCION = "Institución de Educación Superior · SIRES-T EC";
export const MOTIVO_OBSERVACION_POR_DEFECTO =
  "SIMULADO: la denominación del título no coincide con la registrada para la carrera.";

/** Datos que la universidad remite para registrar un título (RF-17). */
export interface DatosRemision {
  tramiteId: string;
  numeroTitulo: string | null;
  sha256Titulo: string | null;
  tituloFirmado: boolean;
  titular: string;
  identificacion: string;
  tituloOtorgado: string;
  carrera: string;
  fechaGrado: string;
  institucion: string;
  /** CTL-19: huella de la bitácora en el momento de remitir. */
  huella: { secuencia: number; hash: string } | null;
}

const CAMPOS: { campo: keyof DatosRemision; nombre: string }[] = [
  { campo: "numeroTitulo", nombre: "número de título" },
  { campo: "sha256Titulo", nombre: "huella SHA-256 del título" },
  { campo: "titular", nombre: "nombre del titular" },
  { campo: "identificacion", nombre: "identificación del titular" },
  { campo: "tituloOtorgado", nombre: "título otorgado" },
  { campo: "carrera", nombre: "carrera" },
  { campo: "fechaGrado", nombre: "fecha de grado" },
  { campo: "huella", nombre: "huella de la bitácora" },
];

/** RF-17: campos obligatorios que faltan; vacío si se puede remitir. */
export function camposFaltantes(d: DatosRemision): string[] {
  const faltan = CAMPOS.filter(({ campo }) => {
    const v = d[campo];
    return v === null || v === undefined || (typeof v === "string" && v.trim() === "");
  }).map(({ nombre }) => nombre);
  if (!d.tituloFirmado) faltan.push("firma del título");
  if (d.sha256Titulo && !/^[0-9a-f]{64}$/.test(d.sha256Titulo)) faltan.push("huella SHA-256 válida");
  if (d.fechaGrado && !/^\d{4}-\d{2}-\d{2}$/.test(d.fechaGrado)) faltan.push("fecha de grado válida");
  return faltan;
}

/** RNF-20: un reintento del mismo envío usa la misma clave; un reenvío tras observación, otra. */
export function claveIdempotencia(tramiteId: string, numeroEnvio: number): string {
  return `${tramiteId}:${numeroEnvio}`;
}

export function numeroRegistro(anio: number, correlativo: number): string {
  return `SNIESE-${anio}-${String(correlativo).padStart(6, "0")}`;
}

export function esSha256(valor: string): boolean {
  return /^[0-9a-f]{64}$/.test(valor);
}

/** Fecha local YYYY-MM-DD (la de la demo si DEMO_FECHA está definida). */
export function fechaIso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
