// POST /api/auth/login: contraseña (CTL-01, CTL-02, CTL-05). El Ente sigue con el OTP (CTL-03).
import { conErrores } from "@/lib/contracts/errores";
import { leerCuerpo, origenDe } from "@/lib/contracts/http";
import { iniciarSesion } from "@/lib/identidad";
import { esquemaLogin } from "@/lib/identidad/esquemas";
import { cookieSesion } from "@/lib/identidad/token";

export const POST = conErrores(async (req: Request) => {
  const { usuario, contrasena } = await leerCuerpo(req, esquemaLogin);
  const r = await iniciarSesion(usuario, contrasena, origenDe(req));
  return Response.json(
    { mfaRequerido: r.mfaRequerido },
    { headers: { "Set-Cookie": cookieSesion(r.token, r.expiraEn), "Cache-Control": "no-store" } },
  );
});
