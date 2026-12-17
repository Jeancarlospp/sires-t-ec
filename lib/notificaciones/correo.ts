// Envío por SMTP. En la demo el servidor es Mailpit: ningún correo sale a internet.
import nodemailer from "nodemailer";

const REMITENTE = "notificaciones@universidad.test";
/** El estudiante no debe esperar a un servidor de correo que no responde. */
const ESPERA_MS = 3000;

export async function enviarCorreo(para: string, asunto: string, texto: string): Promise<void> {
  const url = process.env.SMTP_URL;
  if (!url) throw new Error("Falta la variable de entorno SMTP_URL");
  const transporte = nodemailer.createTransport({
    url,
    connectionTimeout: ESPERA_MS,
    greetingTimeout: ESPERA_MS,
    socketTimeout: ESPERA_MS,
  });
  try {
    await transporte.sendMail({ from: REMITENTE, to: para, subject: asunto, text: texto });
  } finally {
    transporte.close();
  }
}
