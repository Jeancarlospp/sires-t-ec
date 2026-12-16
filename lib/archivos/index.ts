// Puerto real de archivos: análisis (CTL-10), cifrado (CTL-21) y bitácora (CTL-22).
import path from "node:path";
import { mkdirSync } from "node:fs";
import { ErrorDominio } from "@/lib/contracts/errores";
import { EVENTOS } from "@/lib/contracts/eventos";
import type {
  ArchivoGuardado,
  ArchivoNuevo,
  EventoNuevo,
  PuertoArchivos,
} from "@/lib/contracts/puertos";
import { claveDesdeBase64 } from "../cripto/aes";
import { analizarArchivo, nombreSeguro } from "./analisis";
import { guardarCifrado, guardarMetadatos, leerDescifrado, leerMetadatos, sha256 } from "./almacen";

interface Dependencias {
  directorio: () => string;
  clave: () => Buffer;
  auditar: (e: EventoNuevo) => Promise<void>;
}

interface Metadatos {
  nombre: string;
  mime: string;
  propietarioId: string;
  sha256: string;
  bytes: number;
  creadoEn: string;
}

export function crearArchivos(deps: Dependencias): PuertoArchivos {
  return {
    async guardar(a: ArchivoNuevo): Promise<ArchivoGuardado> {
      const analisis = analizarArchivo(a.contenido, a.mime);
      if (!analisis.ok) {
        // CTL-22: en la bitácora solo el código del motivo; nunca el nombre ni el contenido.
        await deps.auditar({
          tipo: EVENTOS.ARCHIVO_RECHAZADO,
          actorId: a.propietarioId,
          resultado: "rechazado",
          origen: "servidor",
          datos: { motivo: analisis.motivo },
        });
        throw new ErrorDominio("ARCHIVO_RECHAZADO", analisis.detalle);
      }

      const dir = deps.directorio();
      const clave = deps.clave();
      const { archivoId, sha256: huella, bytes } = await guardarCifrado(dir, a.contenido, clave);
      const nombre = nombreSeguro(a.nombre);
      const meta: Metadatos = {
        nombre,
        mime: analisis.mime, // el detectado en el contenido, no el declarado
        propietarioId: a.propietarioId,
        sha256: huella,
        bytes,
        creadoEn: new Date().toISOString(),
      };
      await guardarMetadatos(dir, archivoId, meta, clave);
      return { archivoId, sha256: huella, nombre, mime: meta.mime, bytes };
    },

    async leer(archivoId: string) {
      const dir = deps.directorio();
      const clave = deps.clave();
      let contenido: Buffer;
      let meta: Metadatos;
      try {
        // Un id que no es UUID o que no existe se trata igual: no se revela nada más.
        contenido = await leerDescifrado(dir, archivoId, clave);
        meta = await leerMetadatos<Metadatos>(dir, archivoId, clave);
      } catch (error) {
        if (esNoEncontrado(error)) {
          throw new ErrorDominio("RECURSO_NO_ENCONTRADO", "Archivo no encontrado");
        }
        throw error;
      }
      if (sha256(contenido) !== meta.sha256) {
        throw new Error("Integridad del archivo comprometida: el SHA-256 no coincide");
      }
      return { contenido, nombre: meta.nombre, mime: meta.mime };
    },
  };
}

function esNoEncontrado(error: unknown): boolean {
  if (error instanceof Error && error.message === "Identificador de archivo inválido") return true;
  return (error as { code?: unknown } | null)?.code === "ENOENT";
}

let claveCache: Buffer | null = null;

export const archivos = crearArchivos({
  directorio: () => {
    const dir = process.env.ARCHIVOS_DIR || path.join(process.cwd(), "storage");
    mkdirSync(dir, { recursive: true });
    return dir;
  },
  clave: () => {
    // Perezosa: `next build` importa el módulo sin `.env`. Falla cerrado si falta la clave.
    claveCache ??= claveDesdeBase64(process.env.ARCHIVOS_KEY);
    return claveCache;
  },
  // Import dinámico: así las pruebas no cargan la bitácora real ni la base de datos.
  auditar: async (e) => {
    const { audit } = await import("@/lib/auditoria");
    await audit.emit(e);
  },
});
