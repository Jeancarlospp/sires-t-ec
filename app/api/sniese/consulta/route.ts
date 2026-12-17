// GET /api/sniese/consulta?sha256=: verificación pública de autenticidad (RF-31, RF-37).
// Pública a propósito: solo responde a quien ya tiene el documento (su huella de 256 bits no se
// puede adivinar) y nunca devuelve la identificación del titular.
import { conErrores } from "@/lib/contracts/errores";
import { consultaPublica } from "@/lib/sniese";

export const GET = conErrores(async (req: Request) => {
  const sha256 = (new URL(req.url).searchParams.get("sha256") ?? "").trim().toLowerCase();
  return Response.json(await consultaPublica(sha256), { headers: { "Cache-Control": "no-store" } });
});
