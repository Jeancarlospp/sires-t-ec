// Notificaciones (Andrea). Cumple `PuertoNotificaciones` sin cambiar su firma (RF-26, CTL-24).
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { academico } from "@/lib/academico";
import type { Notificacion } from "@/lib/api/tipos";
import { esquemaId } from "@/lib/contracts/esquemas";
import type { PuertoNotificaciones } from "@/lib/contracts/puertos";
import { db } from "@/lib/db";
import { enviarCorreo } from "./correo";
import { mensajeCorreo, tipoParaPanel } from "./mensajes";
import { avisoTabla } from "./schema";

const LIMITE = 50;

const esquemaAviso = z.object({
  usuarioId: z.string().min(1).max(64),
  tipo: z.string().regex(/^[a-z_]+\.[a-z_]+$/).max(64),
  tramiteId: esquemaId,
});
type Aviso = z.infer<typeof esquemaAviso>;

/** Avisos de una persona, del más reciente al más antiguo. */
export async function listarAvisos(usuarioId: string): Promise<Notificacion[]> {
  const filas = await db
    .select()
    .from(avisoTabla)
    .where(eq(avisoTabla.usuarioId, usuarioId))
    .orderBy(desc(avisoTabla.creadoEn))
    .limit(LIMITE);
  return filas.map((f) => ({
    id: f.id,
    tipo: tipoParaPanel(f.tipo),
    tramiteId: f.tramiteId,
    creadaEn: f.creadoEn.toISOString(),
    leida: f.leidoEn !== null,
  }));
}

/** Marca como leídos los avisos propios y devuelve cuántos cambió. */
export async function marcarLeidos(usuarioId: string): Promise<number> {
  const filas = await db
    .update(avisoTabla)
    .set({ leidoEn: new Date() })
    .where(and(eq(avisoTabla.usuarioId, usuarioId), isNull(avisoTabla.leidoEn)))
    .returning({ id: avisoTabla.id });
  return filas.length;
}

async function guardarAviso(aviso: Aviso): Promise<string> {
  const [fila] = await db.insert(avisoTabla).values(aviso).returning({ id: avisoTabla.id });
  return fila.id;
}

async function avisarPorCorreo(avisoId: string, { usuarioId, tipo, tramiteId }: Aviso): Promise<void> {
  // El destinatario sale del sistema académico, nunca de quien llama ni del navegador.
  const { correo } = await academico.estudiante(usuarioId);
  const { asunto, texto } = mensajeCorreo(tipo, tramiteId, process.env.APP_URL ?? "http://localhost:3000");
  await enviarCorreo(correo, asunto, texto);
  await db.update(avisoTabla).set({ correoEnviadoEn: new Date() }).where(eq(avisoTabla.id, avisoId));
}

export const notificaciones: PuertoNotificaciones = {
  /**
   * Nunca lanza: los módulos avisan después de guardar el cambio de estado, y un fallo aquí no
   * debe hacer que una operación ya guardada responda con error. El aviso se guarda antes de
   * enviar el correo, así que llega a la aplicación aunque el correo falle.
   */
  async enviar(n): Promise<void> {
    try {
      const aviso = esquemaAviso.parse(n);
      await avisarPorCorreo(await guardarAviso(aviso), aviso);
    } catch (error) {
      // Solo el nombre del error: el mensaje puede traer el correo o la cédula (CTL-22).
      console.error(`[notificaciones] aviso incompleto: ${error instanceof Error ? error.name : "ErrorDesconocido"}`);
    }
  },
};
