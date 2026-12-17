// Cliente HTTP del frontend. Las páginas nunca tocan la base (regla 9): todo pasa por aquí.
//
// Errores: la API responde { error: { codigo, mensaje } } (regla 4). Se convierte en ErrorApi
// con el mismo código, para que la interfaz decida qué mostrar sin leer texto.
//
// Respaldo con mocks: mientras el módulo de otra persona no llega a main, su ruta no existe y
// Next responde un 404 en HTML (no JSON). Solo en ese caso, y solo con NEXT_PUBLIC_USE_MOCKS=true,
// se usa el mock. Un 404 de la propia API (JSON con RECURSO_NO_ENCONTRADO) nunca cae al mock.

export const USAR_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS === "true";

/** Código propio del cliente: la ruta todavía no existe en el servidor. */
export const RUTA_NO_DISPONIBLE = "RUTA_NO_DISPONIBLE";
/** Código propio del cliente: no hubo respuesta (servidor caído o sin red). */
export const SIN_CONEXION = "SIN_CONEXION";

export class ErrorApi extends Error {
  constructor(
    public codigo: string,
    mensaje: string,
    public estado: number,
  ) {
    super(mensaje);
    this.name = "ErrorApi";
  }
}

const MENSAJE_GENERICO = "No se pudo completar la operación. Inténtalo de nuevo.";

async function errorDe(res: Response): Promise<ErrorApi> {
  const tipo = res.headers.get("content-type") ?? "";
  if (!tipo.includes("application/json")) {
    if (res.status === 404) {
      return new ErrorApi(RUTA_NO_DISPONIBLE, "Esta función todavía no está disponible", 404);
    }
    return new ErrorApi("ERROR_SERVIDOR", MENSAJE_GENERICO, res.status);
  }
  const cuerpo = (await res.json().catch(() => null)) as {
    error?: { codigo?: string; mensaje?: string };
  } | null;
  return new ErrorApi(
    cuerpo?.error?.codigo ?? "ERROR_SERVIDOR",
    cuerpo?.error?.mensaje ?? MENSAJE_GENERICO,
    res.status,
  );
}

async function enviar(ruta: string, opciones: RequestInit = {}): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(ruta, {
      credentials: "same-origin",
      cache: "no-store",
      ...opciones,
      headers: {
        Accept: "application/json",
        ...(opciones.body ? { "Content-Type": "application/json" } : {}),
        ...opciones.headers,
      },
    });
  } catch {
    throw new ErrorApi(SIN_CONEXION, "No se pudo conectar con el servidor", 0);
  }
  if (!res.ok) throw await errorDe(res);
  return res;
}

export async function pedir<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  const res = await enviar(ruta, opciones);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export function enviarJson<T>(ruta: string, cuerpo: unknown, metodo: "POST" | "PUT" = "POST"): Promise<T> {
  return pedir<T>(ruta, { method: metodo, body: JSON.stringify(cuerpo) });
}

/** Descarga un archivo de la API y lo entrega al navegador como adjunto. */
export async function descargar(ruta: string, nombrePorDefecto: string): Promise<void> {
  const res = await enviar(ruta, { headers: { Accept: "*/*" } });
  const disposicion = res.headers.get("content-disposition") ?? "";
  const nombre = /filename="([^"]+)"/.exec(disposicion)?.[1] ?? nombrePorDefecto;
  const url = URL.createObjectURL(await res.blob());
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Usa la ruta real; si todavía no existe y los mocks están activos, usa el mock. */
export async function conRespaldo<T>(real: () => Promise<T>, mock: () => T | Promise<T>): Promise<T> {
  try {
    return await real();
  } catch (e) {
    if (USAR_MOCKS && e instanceof ErrorApi && e.codigo === RUTA_NO_DISPONIBLE) return mock();
    throw e;
  }
}

/** Mensaje para el usuario a partir de cualquier error. */
export function mensajeDe(e: unknown): string {
  if (e instanceof ErrorApi) return e.message;
  return MENSAJE_GENERICO;
}

/** Código del error, o null si no es un ErrorApi. */
export function codigoDe(e: unknown): string | null {
  return e instanceof ErrorApi ? e.codigo : null;
}
