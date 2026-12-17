// POST /api/auth/otp: segundo factor del Ente. Con { otp } lo verifica y entrega una sesión nueva;
// sin cuerpo reenvía el código al correo de la cuenta.
import { conErrores } from "@/lib/contracts/errores";
import { leerCuerpo } from "@/lib/contracts/http";
import { reenviarCodigoIngreso, verificarOtpIngreso } from "@/lib/identidad";
import { esquemaOtp } from "@/lib/identidad/esquemas";
import { cookieSesion } from "@/lib/identidad/token";

export const POST = conErrores(async (req: Request) => {
  const { otp } = await leerCuerpo(req, esquemaOtp);
  if (!otp) {
    await reenviarCodigoIngreso(req);
    return Response.json({ enviado: true }, { headers: { "Cache-Control": "no-store" } });
  }
  const r = await verificarOtpIngreso(req, otp);
  return Response.json(
    { mfaRequerido: false },
    { headers: { "Set-Cookie": cookieSesion(r.token, r.expiraEn), "Cache-Control": "no-store" } },
  );
});
