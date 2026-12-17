import type { Metadata } from "next";
import { PanelSniese } from "./panel";

export const metadata: Metadata = { title: "Registro SNIESE" };

// Regla 9: la página no toca la base. Cada acción va a /api/sniese, que exige el permiso
// registrar y la sesión con MFA en el servidor (CTL-03, CTL-06).
export default function PaginaSniese() {
  return <PanelSniese />;
}
