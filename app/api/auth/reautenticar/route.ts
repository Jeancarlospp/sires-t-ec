// POST /api/auth/reautenticar: OTP antes de firmar, vigente 5 minutos (CTL-15).
// Sin { otp } envía un código nuevo al correo; con { otp } lo verifica.
import { conErrores } from "@/lib/contracts/errores";
import { leerCuerpo } from "@/lib/contracts/http";
import { reautenticar } from "@/lib/identidad";
import { esquemaOtp } from "@/lib/identidad/esquemas";

export const POST = conErrores(async (req: Request) => {
  const { otp } = await leerCuerpo(req, esquemaOtp);
  const r = await reautenticar(req, otp);
  return Response.json(r, { headers: { "Cache-Control": "no-store" } });
});
