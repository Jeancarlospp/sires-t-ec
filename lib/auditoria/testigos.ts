// Testigos externos de la bitácora (CTL-19): terceros que guardan la huella
// fuera del alcance de quien administra la base y el servidor.
// - Contraloría: recibe un correo de cierre con la huella (solo la huella, sin datos personales).
// - SNIESE: recibe la huella en cada remisión de un título.
import nodemailer from "nodemailer";
import { sniese } from "@/lib/sniese";
import type { Huella } from "./cadena";
import {
  esAsuntoDeAnclaje,
  leerMensajeAnclaje,
  mensajeAnclaje,
  type HuellaAnclada,
} from "./anclaje";

const REMITENTE = "bitacora@universidad.test";

function variable(nombre: "SMTP_URL" | "CONTRALORIA_CORREO" | "MAILPIT_API"): string {
  const valor = process.env[nombre];
  if (!valor) throw new Error(`Falta la variable de entorno ${nombre}`);
  return valor;
}

/** Envía a la Contraloría la huella de cierre de la bitácora. Solo la huella: ningún dato personal. */
export async function enviarAnclajeContraloria(huella: Huella, fecha: string): Promise<void> {
  const { asunto, texto } = mensajeAnclaje(huella, fecha);
  const transporte = nodemailer.createTransport(variable("SMTP_URL"));
  try {
    await transporte.sendMail({
      from: REMITENTE,
      to: variable("CONTRALORIA_CORREO"),
      subject: asunto,
      text: texto,
    });
  } finally {
    transporte.close();
  }
}

interface ResumenMailpit {
  ID: string;
  Subject: string;
  Created: string;
}

const PAGINA = 250;
const MAX_CORREOS = 10_000;

async function pedirJson<T>(url: string): Promise<T> {
  const respuesta = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(5000) });
  if (!respuesta.ok) throw new Error(`Mailpit respondió ${respuesta.status}`);
  return (await respuesta.json()) as T;
}

/**
 * Lee las huellas que recibió la Contraloría (buzón de Mailpit).
 * Si el buzón no responde, lanza un error y NO devuelve una lista vacía: un testigo
 * que no responde no puede confirmar la integridad (una lista vacía parecería "nada que comparar").
 */
export async function leerAnclajesContraloria(): Promise<HuellaAnclada[]> {
  const api = variable("MAILPIT_API").replace(/\/+$/, "");
  const destino = variable("CONTRALORIA_CORREO");
  const consulta = encodeURIComponent(`to:${destino}`);
  // Mailpit devuelve primero los correos más nuevos. Con una sola página de 500, los anclajes
  // más antiguos quedarían fuera y se marcarían como perdidos sin estarlo: se pagina hasta
  // leer todo, con un tope para que un buzón inundado no deje colgada la verificación.
  const resumenes: ResumenMailpit[] = [];
  for (let inicio = 0; inicio < MAX_CORREOS; inicio += PAGINA) {
    const pagina = await pedirJson<{ messages?: ResumenMailpit[] }>(
      `${api}/api/v1/search?query=${consulta}&start=${inicio}&limit=${PAGINA}`,
    );
    const mensajes = pagina.messages ?? [];
    resumenes.push(...mensajes);
    if (mensajes.length < PAGINA) break;
  }

  const anclajes: HuellaAnclada[] = [];
  for (const resumen of resumenes) {
    if (!esAsuntoDeAnclaje(resumen.Subject)) continue;
    const mensaje = await pedirJson<{ Text?: string }>(
      `${api}/api/v1/message/${encodeURIComponent(resumen.ID)}`,
    );
    const leido = leerMensajeAnclaje(mensaje.Text ?? "");
    if (!leido) continue;
    anclajes.push({ testigo: "CONTRALORIA", ...leido.huella, ancladaEn: resumen.Created });
  }
  return anclajes;
}

/** Huellas que recibió el SNIESE en las remisiones. */
export async function leerAnclajesSniese(): Promise<HuellaAnclada[]> {
  const recibidas = await sniese.huellasRecibidas();
  return recibidas.map((h) => ({
    testigo: "SNIESE" as const,
    secuencia: h.secuencia,
    hash: h.hash,
    ancladaEn: h.recibidaEn,
  }));
}
