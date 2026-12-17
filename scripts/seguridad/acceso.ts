/**
 * Script de pruebas de acceso sobre las rutas privadas de la API.
 *
 * Qué demuestra:
 * - RNF-06: pruebas automatizadas de control de acceso por rol, permiso y titularidad.
 * - CTL-06 (AM-10, AM-26): autorización en el servidor con denegación por defecto.
 * - CTL-18 (AM-24): las rutas de demostración exigen permiso y solo existen con DEMO_MODE=true.
 *
 * Comprobaciones por cada ruta privada catalogada:
 * 1. Sin sesión -> 401.
 * 2. Usuario sin el permiso adecuado -> 403 (con TODOS los usuarios del seed que no lo tienen).
 * 3. Trámite de otro estudiante -> 403 (cada estudiante distinto de est.carla pide el trámite de est.carla).
 * 4. Acceso legítimo (opcional) -> 2xx de control, solo en rutas sin efectos secundarios.
 *
 * Uso:
 *   pnpm exec tsx scripts/seguridad/acceso.ts [--url=http://localhost:3000] [--identidad=stub|real]
 *   También acepta la variable de entorno ACCESO_URL.
 *
 * Códigos de salida:
 * - 0: 100 % de rechazos correctos, controles legítimos en 2xx, 0 omitidas y 0 rutas sin catalogar.
 * - 1: alguna prueba falla, queda omitida o existe algún método en app/api sin caso en CATALOGO.
 * - 2: el servidor no responde o los argumentos de línea de comandos son inválidos.
 *
 * Cómo añadir rutas nuevas:
 * - El script recorre cada route.ts dentro de app/api y falla si encuentra un método HTTP no catalogado.
 * - Para cubrir una ruta nueva, agrega un objeto a CATALOGO indicando si es pública o qué permisos/trámite exige.
 *
 * Limitación del stub de identidad (pnpm dev) y prueba con identidad real:
 * - En pnpm dev, el stub (lib/identidad/index.ts) asume "est.ana" cuando no llegan cabecera ni cookie.
 * - Por eso, en modo "stub" la prueba "sin sesión" envía un usuario inexistente (x-demo-usuario: anonimo):
 *   demuestra que la ruta llama a identidad.requireSession y propaga 401, aunque no prueba el rechazo
 *   de cookies vacías o manipuladas.
 * - No ejecutes este script en modo "stub" contra pnpm demo (NODE_ENV=production): el stub falla cerrado (401).
 * - Con la identidad real (modo por defecto, "--identidad=real"):
 *   - "sin sesión" prueba sin credenciales, con x-demo-usuario y con cookie sires_demo_usuario (todas deben dar 401).
 *   - Para 403 y acceso legítimo, iniciarSesionReal() hace POST /api/auth/login con CONTRASENA_DEMO y, en
 *     cuentas del Ente, POST /api/auth/otp con OTP_DEMO (requiere DEMO_MODE=true en el servidor).
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { Permiso } from "../../lib/contracts/permisos";
import { CONTRASENA_DEMO, CUENTAS_ENTE, ESTUDIANTES, OTP_DEMO, TRAMITES_INICIALES } from "../../lib/contracts/seed";

type Metodo = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
const METODOS: readonly Metodo[] = ["GET", "POST", "PUT", "PATCH", "DELETE"];

type UbicacionTramite =
  | { en: "ruta"; segmento: string }
  | { en: "query"; nombre: string }
  | { en: "cuerpo"; campo: string };

interface Caso {
  /** Método HTTP del endpoint. */
  metodo: Metodo;
  /** Ruta como en app/api con corchetes, por ejemplo "/api/tramites/[id]". */
  ruta: string;
  /** Motivo si no exige sesión; las rutas públicas se listan pero no se prueban. */
  publica?: string;
  /** Permisos del Ente exigidos; prueba 403 para todo usuario del seed al que le falte alguno. */
  permisos?: Permiso[];
  /** Identificadores de usuarios adicionales que deben recibir 403. */
  sinPermiso?: string[];
  /** Ubicación del identificador del trámite para probar acceso a un trámite ajeno (403). */
  tramite?: UbicacionTramite;
  /** Valores de otros segmentos dinámicos de la ruta distintos del trámite. */
  params?: Record<string, string>;
  /** Cuerpo JSON para la petición; en rutas con efectos, uno inválido evita cambios si fallara la autorización. */
  cuerpo?: unknown;
  /** Usuario con acceso legítimo para control 2xx; usar SOLO en rutas sin efectos secundarios. */
  legitimo?: string;
  /** CTL-18: si es true, 404 (DEMO_MODE apagado) también cuenta como rechazo correcto. */
  soloDemo?: boolean;
}

const ENTE_TODOS = CUENTAS_ENTE.map((c) => c.usuarioId);
const ENTE_SIN = (permiso: Permiso) => CUENTAS_ENTE.filter((c) => !c.permisos.includes(permiso)).map((c) => c.usuarioId);
const ENTE_SIN_EMISION = CUENTAS_ENTE.filter((c) => !c.permisos.some((p) => p === "emitir" || p === "registrar")).map((c) => c.usuarioId);
const TRAMITE_CARLA = TRAMITES_INICIALES.find((t) => t.usuarioId === "est.carla")?.id ?? "";
const DUENO_AJENO_ID = "est.carla";
const UUID_INEXISTENTE = "00000000-0000-4000-8000-0000000000ff";

const CATALOGO: Caso[] = [
  {
    metodo: "GET",
    ruta: "/api/auditoria/eventos",
    permisos: ["auditar"],
    tramite: { en: "query", nombre: "tramiteId" },
    legitimo: "auditor1",
  },
  {
    metodo: "GET",
    ruta: "/api/auditoria/verificar",
    permisos: ["auditar"],
  },
  {
    metodo: "POST",
    ruta: "/api/auditoria/anclar",
    permisos: ["auditar"],
  },
  {
    metodo: "GET",
    ruta: "/api/auditoria/conciliacion",
    permisos: ["auditar"],
  },
  {
    metodo: "POST",
    ruta: "/api/auditoria/demo/alterar",
    permisos: ["auditar"],
    soloDemo: true,
    // Cuerpo inválido a propósito: si la autorización fallara devuelve 400 y no altera la bitácora.
    cuerpo: {},
  },
  // ---------- Identidad ----------
  { metodo: "POST", ruta: "/api/auth/login", publica: "inicio de sesión" },
  { metodo: "POST", ruta: "/api/auth/logout", publica: "cerrar sesión (sin sesión no hace nada)" },
  { metodo: "POST", ruta: "/api/auth/otp", publica: "segundo factor: exige la sesión pendiente del paso anterior" },
  { metodo: "GET", ruta: "/api/auth/me", legitimo: "est.ana" },
  { metodo: "POST", ruta: "/api/auth/reautenticar", sinPermiso: ESTUDIANTES.map((e) => e.usuarioId), cuerpo: { otp: "000000" } },
  // ---------- Académico y notificaciones ----------
  { metodo: "GET", ruta: "/api/academico/mis-carreras", sinPermiso: CUENTAS_ENTE.map((c) => c.usuarioId), legitimo: "est.ana" },
  { metodo: "GET", ruta: "/api/notificaciones", legitimo: "est.ana" },
  { metodo: "POST", ruta: "/api/notificaciones/leidas" },
  // ---------- SNIESE ----------
  { metodo: "GET", ruta: "/api/sniese", permisos: ["registrar"], legitimo: "registro1" },
  { metodo: "GET", ruta: "/api/sniese/consulta", publica: "verificación pública por huella SHA-256" },
  { metodo: "POST", ruta: "/api/sniese/remitir", permisos: ["registrar"], cuerpo: {} },
  { metodo: "POST", ruta: "/api/sniese/procesar", permisos: ["registrar"] },
  { metodo: "POST", ruta: "/api/sniese/simulador", permisos: ["registrar"], soloDemo: true, cuerpo: {} },
  { metodo: "GET", ruta: "/api/sniese/[tramiteId]", permisos: ["registrar"], params: { tramiteId: TRAMITE_CARLA } },
  // ---------- Trámites ----------
  { metodo: "POST", ruta: "/api/tramites", sinPermiso: ENTE_TODOS, cuerpo: {} },
  { metodo: "GET", ruta: "/api/tramites", permisos: ["verificar"], legitimo: "verificador1" },
  { metodo: "GET", ruta: "/api/tramites/mis", sinPermiso: ENTE_TODOS, legitimo: "est.ana" },
  { metodo: "GET", ruta: "/api/tramites/[id]", tramite: { en: "ruta", segmento: "id" }, sinPermiso: ENTE_SIN("verificar"), legitimo: DUENO_AJENO_ID },
  { metodo: "POST", ruta: "/api/tramites/[id]/documentos", tramite: { en: "ruta", segmento: "id" }, sinPermiso: ENTE_SIN("verificar"), cuerpo: {} },
  { metodo: "GET", ruta: "/api/tramites/[id]/documentos/[documentoId]", permisos: ["verificar"], tramite: { en: "ruta", segmento: "id" }, params: { documentoId: UUID_INEXISTENTE } },
  { metodo: "POST", ruta: "/api/tramites/[id]/tomar", permisos: ["verificar"], tramite: { en: "ruta", segmento: "id" } },
  { metodo: "PUT", ruta: "/api/tramites/[id]/checklist", permisos: ["verificar"], tramite: { en: "ruta", segmento: "id" }, cuerpo: {} },
  { metodo: "POST", ruta: "/api/tramites/[id]/observaciones", permisos: ["verificar"], tramite: { en: "ruta", segmento: "id" }, cuerpo: {} },
  { metodo: "POST", ruta: "/api/tramites/[id]/aprobar", permisos: ["verificar"], tramite: { en: "ruta", segmento: "id" }, cuerpo: {} },
  { metodo: "POST", ruta: "/api/tramites/[id]/resolver-atencion", permisos: ["verificar"], tramite: { en: "ruta", segmento: "id" }, cuerpo: {} },
  { metodo: "POST", ruta: "/api/tramites/[id]/reenviar", tramite: { en: "ruta", segmento: "id" }, sinPermiso: ENTE_TODOS, cuerpo: {} },
  // ---------- Emisión y entrega ----------
  { metodo: "GET", ruta: "/api/emision", sinPermiso: [...ESTUDIANTES.map((e) => e.usuarioId), ...ENTE_SIN_EMISION] },
  { metodo: "GET", ruta: "/api/emision/[tramiteId]", tramite: { en: "ruta", segmento: "tramiteId" }, sinPermiso: ENTE_SIN_EMISION },
  { metodo: "POST", ruta: "/api/emision/[tramiteId]", permisos: ["emitir"], tramite: { en: "ruta", segmento: "tramiteId" } },
  { metodo: "GET", ruta: "/api/emision/documentos/[id]", sinPermiso: ENTE_SIN_EMISION, params: { id: UUID_INEXISTENTE } },
  { metodo: "GET", ruta: "/api/emision/documentos/[id]/integridad", sinPermiso: ENTE_SIN_EMISION, params: { id: UUID_INEXISTENTE } },
  { metodo: "POST", ruta: "/api/emision/documentos/[id]/firmar", permisos: ["emitir"], params: { id: UUID_INEXISTENTE } },
  { metodo: "POST", ruta: "/api/entrega/[tramiteId]/habilitar", permisos: ["registrar"], tramite: { en: "ruta", segmento: "tramiteId" } },
  { metodo: "POST", ruta: "/api/entrega/[tramiteId]/confirmar", tramite: { en: "ruta", segmento: "tramiteId" }, sinPermiso: ENTE_TODOS },
];

const DUENO_AJENO = "est.carla";

interface UsuarioSeed {
  usuarioId: string;
  permisos: Permiso[];
}

const USUARIOS: UsuarioSeed[] = [
  ...ESTUDIANTES.map((e) => ({ usuarioId: e.usuarioId, permisos: [] as Permiso[] })),
  ...CUENTAS_ENTE.map((c) => ({ usuarioId: c.usuarioId, permisos: [...c.permisos] })),
];

function usuariosSinPermiso(caso: Caso): string[] {
  const resultado: string[] = [];
  const agregados = new Set<string>();
  const agregar = (usuarioId: string): void => {
    if (!agregados.has(usuarioId)) {
      agregados.add(usuarioId);
      resultado.push(usuarioId);
    }
  };

  if (caso.permisos && caso.permisos.length > 0) {
    for (const usuario of USUARIOS) {
      if (caso.permisos.some((p) => !usuario.permisos.includes(p))) {
        agregar(usuario.usuarioId);
      }
    }
  }
  if (caso.sinPermiso) {
    for (const usuarioId of caso.sinPermiso) {
      agregar(usuarioId);
    }
  }
  return resultado;
}

function estudiantesAjenos(): string[] {
  return ESTUDIANTES.filter((e) => e.usuarioId !== DUENO_AJENO).map((e) => e.usuarioId);
}

interface CredencialSinSesion {
  etiqueta: string;
  cabeceras: Record<string, string>;
}

interface ModoIdentidad {
  nombre: string;
  sinSesion: CredencialSinSesion[];
  como(usuarioId: string): Promise<Record<string, string> | null>;
}

const MODO_STUB: ModoIdentidad = {
  nombre: "stub (x-demo-usuario)",
  sinSesion: [
    {
      etiqueta: "usuario inexistente",
      cabeceras: { "x-demo-usuario": "anonimo" },
    },
  ],
  async como(usuarioId: string): Promise<Record<string, string>> {
    return { "x-demo-usuario": usuarioId };
  },
};

const sesionesReales = new Map<string, Record<string, string> | null>();

function cookieDe(res: Response): string | null {
  const valor = res.headers.getSetCookie().find((c) => c.startsWith("sires_sesion="));
  return valor ? valor.split(";")[0] : null;
}

/** Ingresa con la contraseña de prueba y, si es del Ente, con el OTP de prueba (DEMO_MODE=true). */
async function iniciarSesionReal(
  base: string,
  usuarioId: string,
): Promise<Record<string, string> | null> {
  if (sesionesReales.has(usuarioId)) return sesionesReales.get(usuarioId) ?? null;
  const json = { "content-type": "application/json" };
  let cabeceras: Record<string, string> | null = null;
  const login = await fetch(`${base}/api/auth/login`, {
    method: "POST", headers: json, body: JSON.stringify({ usuario: usuarioId, contrasena: CONTRASENA_DEMO }),
  });
  let cookie = login.ok ? cookieDe(login) : null;
  if (cookie && ((await login.json()) as { mfaRequerido?: boolean }).mfaRequerido) {
    const otp = await fetch(`${base}/api/auth/otp`, {
      method: "POST", headers: { ...json, cookie }, body: JSON.stringify({ otp: OTP_DEMO }),
    });
    cookie = otp.ok ? cookieDe(otp) : null;
  }
  if (cookie) cabeceras = { cookie };
  sesionesReales.set(usuarioId, cabeceras);
  return cabeceras;
}

function crearModoReal(base: string): ModoIdentidad {
  return {
    nombre: "real (cookie de sesión)",
    sinSesion: [
      { etiqueta: "sin credenciales", cabeceras: {} },
      { etiqueta: "cabecera stub rechazada", cabeceras: { "x-demo-usuario": "auditor1" } },
      { etiqueta: "cookie stub rechazada", cabeceras: { cookie: "sires_demo_usuario=auditor1" } },
    ],
    async como(usuarioId: string): Promise<Record<string, string> | null> {
      return iniciarSesionReal(base, usuarioId);
    },
  };
}

interface RutaDescubierta {
  metodo: Metodo;
  ruta: string;
}

function claveRuta(metodo: Metodo, ruta: string): string {
  return `${metodo} ${ruta}`;
}

function extraerMetodos(contenido: string): Metodo[] {
  const encontrados = new Set<Metodo>();

  const regexDirecto = /export\s+(?:const|let|var|async\s+function|function)\s+(GET|POST|PUT|PATCH|DELETE)\b/g;
  for (const match of contenido.matchAll(regexDirecto)) {
    const metodo = match[1] as Metodo;
    if (METODOS.includes(metodo)) encontrados.add(metodo);
  }

  const regexBloque = /export\s*\{([^}]*)\}/g;
  for (const match of contenido.matchAll(regexBloque)) {
    const lista = match[1] ?? "";
    for (const item of lista.split(",")) {
      const limpio = item.trim();
      const alias = limpio.match(/\bas\s+(GET|POST|PUT|PATCH|DELETE)\b/);
      if (alias && alias[1]) {
        encontrados.add(alias[1] as Metodo);
        continue;
      }
      const directo = limpio.match(/^(GET|POST|PUT|PATCH|DELETE)$/);
      if (directo && directo[1]) {
        encontrados.add(directo[1] as Metodo);
      }
    }
  }

  return METODOS.filter((m) => encontrados.has(m));
}

function descubrirRutas(raizApi: string): RutaDescubierta[] {
  const descubiertas: RutaDescubierta[] = [];

  function recorrer(dir: string, segmentos: string[]): void {
    const entradas = readdirSync(dir, { withFileTypes: true });
    for (const entrada of entradas) {
      const completo = join(dir, entrada.name);
      if (entrada.isDirectory()) {
        const esGrupo = /^\(.*\)$/.test(entrada.name);
        recorrer(completo, esGrupo ? segmentos : [...segmentos, entrada.name]);
      } else if (entrada.isFile() && /^route\.(ts|tsx|js|mjs)$/.test(entrada.name)) {
        const ruta = `/${segmentos.join("/")}`;
        const contenido = readFileSync(completo, "utf8");
        for (const metodo of extraerMetodos(contenido)) {
          descubiertas.push({ metodo, ruta });
        }
      }
    }
  }

  recorrer(raizApi, ["api"]);
  descubiertas.sort((a, b) => {
    const cmpRuta = a.ruta.localeCompare(b.ruta);
    return cmpRuta !== 0 ? cmpRuta : a.metodo.localeCompare(b.metodo);
  });
  return descubiertas;
}

interface PeticionArmada {
  url: string;
  init: RequestInit;
}

function armar(
  base: string,
  caso: Caso,
  tramiteId: string,
  cabeceras: Record<string, string>,
): PeticionArmada {
  const rutaResuelta = caso.ruta.replace(/\[([^\]]+)\]/g, (_completo, segmento: string) => {
    if (caso.tramite?.en === "ruta" && caso.tramite.segmento === segmento) {
      return encodeURIComponent(tramiteId);
    }
    if (caso.params && segmento in caso.params) {
      return encodeURIComponent(caso.params[segmento]);
    }
    throw new Error(`${caso.metodo} ${caso.ruta}: falta el valor del segmento [${segmento}] (params)`);
  });

  const url = new URL(rutaResuelta, `${base}/`);
  if (caso.tramite?.en === "query") {
    url.searchParams.set(caso.tramite.nombre, tramiteId);
  }

  const headers: Record<string, string> = { ...cabeceras };
  let body: string | undefined;

  if (caso.metodo !== "GET" && (caso.cuerpo !== undefined || caso.tramite?.en === "cuerpo")) {
    let payload: unknown = caso.cuerpo;
    if (caso.tramite?.en === "cuerpo") {
      const baseCuerpo =
        caso.cuerpo !== undefined && typeof caso.cuerpo === "object" && caso.cuerpo !== null
          ? (caso.cuerpo as Record<string, unknown>)
          : {};
      payload = { ...baseCuerpo, [caso.tramite.campo]: tramiteId };
    }
    body = JSON.stringify(payload);
    headers["content-type"] = "application/json";
  }

  return {
    url: url.toString(),
    init: {
      method: caso.metodo,
      headers,
      body,
      redirect: "manual",
    },
  };
}

type TipoPrueba = "sin_sesion" | "sin_permiso" | "tramite_ajeno" | "legitimo";

interface Resultado {
  caso: Caso;
  tipo: TipoPrueba;
  quien: string;
  esperado: string;
  obtenido: string;
  estado?: number;
  ok: boolean;
  omitida: boolean;
}

async function enviar(
  peticion: PeticionArmada,
): Promise<{ estado?: number; obtenido: string; errorRed: boolean }> {
  try {
    const res = await fetch(peticion.url, {
      ...peticion.init,
      signal: AbortSignal.timeout(60_000),
    });
    const texto = await res.text();
    let codigo: string | undefined;
    try {
      const parsed = JSON.parse(texto) as { error?: { codigo?: unknown } } | null;
      if (parsed && typeof parsed.error?.codigo === "string") {
        codigo = parsed.error.codigo;
      }
    } catch {
      // La respuesta no es JSON; basta el código HTTP.
    }
    return {
      estado: res.status,
      obtenido: codigo ? `${res.status} ${codigo}` : String(res.status),
      errorRed: false,
    };
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : String(error);
    return {
      obtenido: `error: ${mensaje}`,
      errorRed: true,
    };
  }
}

async function ejecutarCaso(
  base: string,
  caso: Caso,
  tramiteAjeno: string,
  modo: ModoIdentidad,
  cacheCabeceras: Map<string, Record<string, string> | null>,
): Promise<Resultado[]> {
  const resultados: Resultado[] = [];

  const obtenerCabeceras = async (usuarioId: string): Promise<Record<string, string> | null> => {
    if (!cacheCabeceras.has(usuarioId)) {
      cacheCabeceras.set(usuarioId, await modo.como(usuarioId));
    }
    return cacheCabeceras.get(usuarioId) ?? null;
  };

  const evaluarRechazo = async (
    tipo: "sin_sesion" | "sin_permiso" | "tramite_ajeno",
    quien: string,
    cabeceras: Record<string, string> | null,
    estadosEsperados: number[],
    etiquetaEsperado: string,
  ): Promise<Resultado> => {
    if (!cabeceras) {
      return {
        caso,
        tipo,
        quien,
        esperado: etiquetaEsperado,
        obtenido: "omitida (sesión real no implementada)",
        ok: false,
        omitida: true,
      };
    }
    const peticion = armar(base, caso, tramiteAjeno, cabeceras);
    const resp = await enviar(peticion);
    const ok = !resp.errorRed && resp.estado !== undefined && estadosEsperados.includes(resp.estado);
    return {
      caso,
      tipo,
      quien,
      esperado: etiquetaEsperado,
      obtenido: resp.obtenido,
      estado: resp.estado,
      ok,
      omitida: false,
    };
  };

  // 1. Sin sesión -> 401 (o 404 si soloDemo con DEMO_MODE apagado).
  const estadosSinSesion = caso.soloDemo ? [401, 404] : [401];
  const etiquetaSinSesion = caso.soloDemo ? "401 (o 404 sin demo)" : "401";
  for (const cred of modo.sinSesion) {
    resultados.push(
      await evaluarRechazo("sin_sesion", cred.etiqueta, cred.cabeceras, estadosSinSesion, etiquetaSinSesion),
    );
  }

  // 2. Sin permiso -> 403 (o 404 si soloDemo).
  const estadosSinPermiso = caso.soloDemo ? [403, 404] : [403];
  const etiquetaSinPermiso = caso.soloDemo ? "403 (o 404 sin demo)" : "403";
  for (const usuarioId of usuariosSinPermiso(caso)) {
    const cabeceras = await obtenerCabeceras(usuarioId);
    resultados.push(
      await evaluarRechazo("sin_permiso", usuarioId, cabeceras, estadosSinPermiso, etiquetaSinPermiso),
    );
  }

  // 3. Trámite de otro estudiante -> 403 (o 404 si soloDemo).
  if (caso.tramite) {
    const estadosAjeno = caso.soloDemo ? [403, 404] : [403];
    const etiquetaAjeno = caso.soloDemo ? "403 (o 404 sin demo)" : "403";
    for (const usuarioId of estudiantesAjenos()) {
      const cabeceras = await obtenerCabeceras(usuarioId);
      resultados.push(
        await evaluarRechazo("tramite_ajeno", usuarioId, cabeceras, estadosAjeno, etiquetaAjeno),
      );
    }
  }

  // 4. Control de acceso legítimo -> 2xx.
  if (caso.legitimo) {
    const cabeceras = await obtenerCabeceras(caso.legitimo);
    if (!cabeceras) {
      resultados.push({
        caso,
        tipo: "legitimo",
        quien: caso.legitimo,
        esperado: "2xx",
        obtenido: "omitida (sesión real no implementada)",
        ok: false,
        omitida: true,
      });
    } else {
      const peticion = armar(base, caso, tramiteAjeno, cabeceras);
      const resp = await enviar(peticion);
      const ok = !resp.errorRed && resp.estado !== undefined && resp.estado >= 200 && resp.estado < 300;
      resultados.push({
        caso,
        tipo: "legitimo",
        quien: caso.legitimo,
        esperado: "2xx",
        obtenido: resp.obtenido,
        estado: resp.estado,
        ok,
        omitida: false,
      });
    }
  }

  return resultados;
}

function resumirCelda(resultados: Resultado[], tipo: TipoPrueba): string {
  const grupo = resultados.filter((r) => r.tipo === tipo);
  if (grupo.length === 0) return "-";
  const fallas = grupo.filter((r) => !r.ok).length;
  if (fallas === 0) return `OK ${grupo.length}/${grupo.length}`;
  return `FALLA ${fallas}/${grupo.length}`;
}

function imprimirTabla(porCaso: Map<string, Resultado[]>, casos: Caso[]): void {
  const filas = casos.map((caso) => {
    const res = porCaso.get(claveRuta(caso.metodo, caso.ruta)) ?? [];
    return [
      caso.metodo,
      caso.ruta,
      resumirCelda(res, "sin_sesion"),
      resumirCelda(res, "sin_permiso"),
      resumirCelda(res, "tramite_ajeno"),
      resumirCelda(res, "legitimo"),
    ];
  });

  const encabezados = [
    "Método",
    "Ruta",
    "Sin sesión (401)",
    "Sin permiso (403)",
    "Trámite ajeno (403)",
    "Acceso legítimo",
  ];

  const anchos = encabezados.map((enc, idx) =>
    Math.max(enc.length, ...filas.map((f) => f[idx].length)),
  );

  const formatearFila = (celdas: string[]): string =>
    celdas.map((c, i) => c.padEnd(anchos[i])).join(" | ");

  console.log(formatearFila(encabezados));
  console.log(anchos.map((a) => "-".repeat(a)).join("-+-"));
  for (const fila of filas) {
    console.log(formatearFila(fila));
  }
}

function etiquetaTipo(tipo: TipoPrueba): string {
  switch (tipo) {
    case "sin_sesion":
      return "sin sesión";
    case "sin_permiso":
      return "sin permiso";
    case "tramite_ajeno":
      return "trámite ajeno";
    case "legitimo":
      return "acceso legítimo";
  }
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      url: { type: "string" },
      identidad: { type: "string", default: "real" },
    },
    strict: true,
  });

  const baseRaw = values.url ?? process.env.ACCESO_URL ?? "http://localhost:3000";
  const base = baseRaw.replace(/\/+$/, "");

  const modoArg = values.identidad;
  if (modoArg !== "stub" && modoArg !== "real") {
    console.error(`Valor inválido para --identidad: "${modoArg}". Usa "stub" o "real".`);
    process.exitCode = 2;
    return;
  }
  const modo = modoArg === "real" ? crearModoReal(base) : MODO_STUB;

  const tramiteAjeno = TRAMITES_INICIALES.find((t) => t.usuarioId === DUENO_AJENO)?.id;
  if (!tramiteAjeno) {
    console.error(`No se encontró un trámite inicial para ${DUENO_AJENO} en lib/contracts/seed.ts.`);
    process.exitCode = 1;
    return;
  }

  const raizApi = join(process.cwd(), "app", "api");
  const descubiertas = descubrirRutas(raizApi);

  const mapaCatalogo = new Map<string, Caso>();
  for (const caso of CATALOGO) {
    mapaCatalogo.set(claveRuta(caso.metodo, caso.ruta), caso);
  }
  const mapaDescubiertas = new Map<string, RutaDescubierta>();
  for (const desc of descubiertas) {
    mapaDescubiertas.set(claveRuta(desc.metodo, desc.ruta), desc);
  }

  const sinCaso: RutaDescubierta[] = [];
  const aProbar: Caso[] = [];
  const publicas: Caso[] = [];

  for (const desc of descubiertas) {
    const caso = mapaCatalogo.get(claveRuta(desc.metodo, desc.ruta));
    if (!caso) {
      sinCaso.push(desc);
    } else if (caso.publica) {
      publicas.push(caso);
    } else {
      aProbar.push(caso);
    }
  }

  const noExisten: Caso[] = CATALOGO.filter(
    (c) => !mapaDescubiertas.has(claveRuta(c.metodo, c.ruta)),
  );

  for (const caso of aProbar) {
    try {
      armar(base, caso, tramiteAjeno, {});
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
      return;
    }
  }

  console.log(`Pruebas de acceso (RNF-06, CTL-06) contra ${base} · identidad: ${modo.nombre}`);
  console.log(
    `Rutas descubiertas en app/api: ${descubiertas.length} (${aProbar.length} privadas, ${publicas.length} públicas, ${sinCaso.length} sin catalogar)`,
  );
  console.log("");

  try {
    await fetch(base, { redirect: "manual", signal: AbortSignal.timeout(60_000) });
  } catch {
    console.error(
      `No responde ${base}. Levanta la app con pnpm dev (y pnpm db:reset antes) o indica otra con --url.`,
    );
    process.exitCode = 2;
    return;
  }

  const cacheCabeceras = new Map<string, Record<string, string> | null>();
  const porCaso = new Map<string, Resultado[]>();
  const todosResultados: Resultado[] = [];

  for (const caso of aProbar) {
    const resultados = await ejecutarCaso(base, caso, tramiteAjeno, modo, cacheCabeceras);
    porCaso.set(claveRuta(caso.metodo, caso.ruta), resultados);
    todosResultados.push(...resultados);
  }

  imprimirTabla(porCaso, aProbar);

  if (publicas.length > 0) {
    console.log("");
    console.log("Rutas públicas (excluidas de las pruebas de rechazo):");
    for (const p of publicas) {
      console.log(`  - ${p.metodo} ${p.ruta}: ${p.publica}`);
    }
  }

  const fallas = todosResultados.filter((r) => !r.ok && !r.omitida);
  if (fallas.length > 0) {
    console.log("");
    console.log("Fallas detectadas:");
    for (const f of fallas) {
      console.log(
        `  - ${f.caso.metodo} ${f.caso.ruta} · ${etiquetaTipo(f.tipo)} · ${f.quien}: esperado ${f.esperado}, obtenido ${f.obtenido}`,
      );
    }
  }

  const omitidas = todosResultados.filter((r) => r.omitida);
  if (omitidas.length > 0) {
    console.log("");
    console.log(
      `Pruebas omitidas: ${omitidas.length} (falta implementar iniciarSesionReal en scripts/seguridad/acceso.ts).`,
    );
  }

  if (sinCaso.length > 0) {
    console.log("");
    console.log("Rutas descubiertas sin caso en CATALOGO (agrega estas entradas):");
    for (const r of sinCaso) {
      console.log(`  { metodo: "${r.metodo}", ruta: "${r.ruta}", permisos: [/* ? */] },`);
    }
  }

  if (noExisten.length > 0) {
    console.log("");
    console.log("Aviso: entradas de CATALOGO que aún no existen en app/api (omitidas):");
    for (const c of noExisten) {
      console.log(`  - ${c.metodo} ${c.ruta}`);
    }
  }

  const rechazos = todosResultados.filter((r) => r.tipo !== "legitimo");
  const rechazosOk = rechazos.filter((r) => r.ok).length;
  const totalRechazos = rechazos.length;
  const porcentaje =
    totalRechazos > 0 ? ((rechazosOk / totalRechazos) * 100).toFixed(1).replace(".", ",") : "0,0";

  const legitimos = todosResultados.filter((r) => r.tipo === "legitimo");
  const legitimosOk = legitimos.filter((r) => r.ok).length;

  console.log("");
  console.log(`Rechazos correctos: ${rechazosOk}/${totalRechazos} (${porcentaje} %)`);
  console.log(`Acceso legítimo (control): ${legitimosOk}/${legitimos.length}`);

  if (modoArg === "stub" && legitimos.some((r) => r.estado === 401)) {
    console.log(
      "Aviso: un control legítimo devolvió 401 con el stub. ¿La identidad ya no es el stub? Prueba con --identidad=real.",
    );
  }

  const exito =
    totalRechazos > 0 &&
    rechazosOk === totalRechazos &&
    legitimosOk === legitimos.length &&
    omitidas.length === 0 &&
    sinCaso.length === 0;

  console.log(`Resultado: ${exito ? "OK (100 % de rechazos correctos)" : "FALLA"}`);
  process.exitCode = exito ? 0 : 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 2;
});
