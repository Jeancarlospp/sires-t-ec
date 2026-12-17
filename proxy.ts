// Primera barrera (CTL-06, denegación por defecto): sin una cookie de sesión con firma válida no se
// llega a las pantallas privadas ni a la API. No reemplaza a identidad.requireSession, que cada ruta
// sigue llamando y que además revisa revocación, inactividad, MFA y permisos en la base.
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { COOKIE_SESION, verificarToken } from "@/lib/identidad/token";

/** Rutas de la API que se usan sin sesión: ingresar y la consulta pública de autenticidad. */
const API_PUBLICA = ["/api/auth/login", "/api/auth/logout", "/api/sniese/consulta"];

function ingresoPara(ruta: string): string {
  return ruta.startsWith("/ente") ? "/ente/ingresar" : "/ingresar";
}

export async function proxy(request: NextRequest) {
  const ruta = request.nextUrl.pathname;
  if (ruta === "/ente/ingresar" || API_PUBLICA.includes(ruta)) return NextResponse.next();

  const valida = (await verificarToken(request.cookies.get(COOKIE_SESION)?.value)) !== null;
  if (valida) return NextResponse.next();

  if (ruta.startsWith("/api/")) {
    return NextResponse.json(
      { error: { codigo: "NO_AUTENTICADO", mensaje: "Se requiere iniciar sesión" } },
      { status: 401 },
    );
  }
  const destino = request.nextUrl.clone();
  destino.pathname = ingresoPara(ruta);
  destino.search = "";
  return NextResponse.redirect(destino);
}

export const config = {
  matcher: ["/ente/:path*", "/api/:path*", "/inicio", "/tramite/:path*"],
};
