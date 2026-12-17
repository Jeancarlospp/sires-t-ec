// GET /api/auth/me: quién es la sesión actual, para mostrar la interfaz (la autorización es del servidor).
import { conErrores } from "@/lib/contracts/errores";
import { perfil } from "@/lib/identidad";

export const GET = conErrores(async (req: Request) =>
  Response.json(await perfil(req), { headers: { "Cache-Control": "no-store" } }),
);
