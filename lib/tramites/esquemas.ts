// Esquemas Zod del módulo de trámites. La entrada siempre se valida en el servidor (RNF-07).
import { z } from "zod";
import { esquemaCarreraId, esquemaId } from "@/lib/contracts/esquemas";

// El contenido viaja en base64 porque `leerCuerpo` exige JSON. Kenned analiza los
// magic bytes en archivos.guardar; aquí solo se limita el tamaño del cuerpo.
const MAX_BASE64 = 7 * 1024 * 1024; // ~5 MB decodificados

export const esquemaDocumentoEntrada = z.object({
  tipo: z.string().min(1).max(64),
  nombre: z.string().min(1).max(255),
  mime: z.string().min(1).max(128),
  contenidoBase64: z.string().min(1).max(MAX_BASE64),
});

export type DocumentoEntrada = z.infer<typeof esquemaDocumentoEntrada>;

export const esquemaDocumentos = z.array(esquemaDocumentoEntrada).min(1).max(10);

export const esquemaNuevoTramite = z.object({
  // CTL-07: el cliente solo envía la carrera y los documentos. Zod descarta
  // cualquier campo extra (nombre, cédula, notas): los datos que van al título
  // se leen de academico en el servidor, nunca de este cuerpo.
  carreraId: esquemaCarreraId,
  documentos: esquemaDocumentos,
});

export const esquemaChecklist = z.object({
  items: z
    .array(
      z.object({
        item: z.string().min(1).max(64),
        conforme: z.boolean(),
      }),
    )
    .min(1)
    .max(30),
  cedula: z.string().max(20).optional(),
});

export const esquemaObservacion = z.object({
  documentoId: esquemaId.optional(),
  descripcion: z.string().min(5).max(1000),
});

export const esquemaRespuesta = z.object({
  observacionId: esquemaId,
  respuesta: z.string().min(1).max(1000),
  documento: esquemaDocumentoEntrada.optional(),
});

export const esquemaReenviar = z.object({
  respuestas: z.array(esquemaRespuesta).min(1).max(30),
});

export const esquemaResolverAtencion = z.object({
  accion: z.enum(["reanudar", "cerrar"]),
  motivo: z.string().min(5).max(500),
});
