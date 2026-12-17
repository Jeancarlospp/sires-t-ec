import type { EnlaceMenu } from "@/components/encabezado";
import type { Permiso } from "@/lib/contracts/permisos";

/**
 * Menú del Ente: cada enlace aparece si la cuenta tiene alguno de sus permisos.
 * Ocultar un enlace es comodidad: el servidor vuelve a exigir el permiso (CTL-06).
 */
export const MENU_ENTE: (EnlaceMenu & { permisos: Permiso[]; descripcion: string })[] = [
  { href: "/ente/bandeja", etiqueta: "Bandeja", permisos: ["verificar"], descripcion: "Verificar solicitudes, registrar observaciones y aprobar." },
  { href: "/ente/emision", etiqueta: "Emisión y entrega", permisos: ["emitir", "registrar"], descripcion: "Generar y firmar el acta y el título; habilitar la entrega." },
  { href: "/ente/sniese", etiqueta: "SNIESE", permisos: ["registrar"], descripcion: "Remitir al SNIESE y seguir el registro oficial." },
  { href: "/ente/auditoria", etiqueta: "Auditoría", permisos: ["auditar"], descripcion: "Bitácora encadenada, anclaje y conciliación (solo lectura)." },
];

export function menuPara(permisos: readonly Permiso[]) {
  return MENU_ENTE.filter((e) => e.permisos.some((p) => permisos.includes(p)));
}
