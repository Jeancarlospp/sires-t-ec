// Envío del código de verificación al correo institucional de la cuenta (CTL-03, CTL-15).
// El correo solo lleva el código y su vigencia: ni nombres, ni cédula, ni datos del trámite (CTL-22).
import nodemailer from "nodemailer";

const ASUNTOS = {
  login: "Código de acceso a SIRES-T EC",
  reautenticar: "Código para confirmar la firma en SIRES-T EC",
} as const;

export async function enviarCodigo(
  correo: string,
  codigo: string,
  proposito: keyof typeof ASUNTOS,
): Promise<boolean> {
  const smtp = process.env.SMTP_URL;
  if (!smtp) return false;
  try {
    const url = new URL(smtp);
    const transporte = nodemailer.createTransport({
      host: url.hostname,
      port: Number(url.port || 25),
      secure: url.protocol === "smtps:",
      connectionTimeout: 4000,
      greetingTimeout: 4000,
      socketTimeout: 4000,
    });
    await transporte.sendMail({
      from: "SIRES-T EC <no-responder@sires-t.ec>",
      to: correo,
      subject: ASUNTOS[proposito],
      text: [
        `Tu código es: ${codigo}`,
        "",
        "Vence en 5 minutos y admite 3 intentos.",
        "Si no fuiste tú, ignora este mensaje y avisa a Secretaría General.",
      ].join("\n"),
    });
    return true;
  } catch (error) {
    // Nunca el mensaje (puede traer la dirección): solo el tipo de error.
    console.error(`[identidad] no se pudo enviar el código: ${error instanceof Error ? error.name : "Error"}`);
    return false;
  }
}
