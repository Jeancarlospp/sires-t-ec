// STUB de Fase 0: datos fijos en memoria. Lo reemplaza Kenned en su rama; la firma del puerto no cambia.
import { createHash, randomUUID } from "node:crypto";
import { ErrorDominio } from "@/lib/contracts/errores";
import type { ArchivoGuardado, ArchivoNuevo, PuertoArchivos } from "@/lib/contracts/puertos";

const MAXIMO_BYTES = 5 * 1024 * 1024;

interface Almacenado {
  contenido: Buffer;
  nombre: string;
  mime: string;
  propietarioId: string;
}
interface EstadoArchivos {
  archivos: Map<string, Almacenado>;
}

const g = globalThis as unknown as { __sires_archivos?: EstadoArchivos };
const estado: EstadoArchivos = (g.__sires_archivos ??= { archivos: new Map() });

export const archivos: PuertoArchivos = {
  async guardar(a: ArchivoNuevo): Promise<ArchivoGuardado> {
    if (a.contenido.length > MAXIMO_BYTES) {
      throw new ErrorDominio("ARCHIVO_RECHAZADO", "El archivo supera el tamaño máximo de 5 MB");
    }
    const archivoId = randomUUID();
    const sha256 = createHash("sha256").update(a.contenido).digest("hex");
    estado.archivos.set(archivoId, {
      contenido: a.contenido,
      nombre: a.nombre,
      mime: a.mime,
      propietarioId: a.propietarioId,
    });
    return { archivoId, sha256, nombre: a.nombre, mime: a.mime, bytes: a.contenido.length };
  },

  async leer(archivoId: string) {
    const guardado = estado.archivos.get(archivoId);
    if (!guardado) throw new ErrorDominio("RECURSO_NO_ENCONTRADO", "Archivo no encontrado");
    return { contenido: guardado.contenido, nombre: guardado.nombre, mime: guardado.mime };
  },
};
