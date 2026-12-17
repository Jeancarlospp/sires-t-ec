import type { EnlaceMenu } from "@/components/encabezado";
import type { Permiso } from "@/lib/contracts/permisos";

/**
 * Menú del Ente: cada enlace aparece si la cuenta tiene alguno de sus permisos.
 * Ocultar un enlace es comodidad: el servidor vuelve a exigir el permiso (CTL-06).
 */
export const MENU_ENTE: (EnlaceMenu & { permisos: Permiso[]; descripcion: string })[] = [
  { href: "/ente/bandeja", etiqueta: "Solicitudes", permisos: ["verificar"], descripcion: "Revisa las solicitudes de título, registra observaciones y apruébalas." },
  { href: "/ente/emision", etiqueta: "Emisión y entrega", permisos: ["emitir", "registrar"], descripcion: "Genera y firma el acta y el título, y habilita la entrega al graduado." },
  { href: "/ente/sniese", etiqueta: "Registro SNIESE", permisos: ["registrar"], descripcion: "Envía los títulos firmados al SNIESE y sigue su registro oficial." },
  { href: "/ente/auditoria", etiqueta: "Auditoría", permisos: ["auditar"], descripcion: "Consulta el historial de acciones y revisa que todo cuadre." },
];

export function menuPara(permisos: readonly Permiso[]) {
  return MENU_ENTE.filter((e) => e.permisos.some((p) => permisos.includes(p)));
}
