// POST /api/auth/logout: revoca la sesión en el servidor y borra la cookie (CTL-04).
import { conErrores } from "@/lib/contracts/errores";
import { cerrarSesion } from "@/lib/identidad";
import { cookieBorrada } from "@/lib/identidad/token";

export const POST = conErrores(async (req: Request) => {
  await cerrarSesion(req);
  return new Response(null, { status: 204, headers: { "Set-Cookie": cookieBorrada(), "Cache-Control": "no-store" } });
});
