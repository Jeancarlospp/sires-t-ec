// Fase 0: deja pasar todo. Alex lo reemplaza por el que exige sesión en /ente/* y /api/*.
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  void request;
  return NextResponse.next();
}

export const config = {
  matcher: ["/ente/:path*", "/api/:path*"],
};
