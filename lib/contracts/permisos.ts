// Contrato congelado: rol único del Ente con permisos por cuenta (plan sección 4).

export const ROLES = ["ESTUDIANTE", "ENTE"] as const;
export type Rol = (typeof ROLES)[number];

export const PERMISOS = ["verificar", "emitir", "registrar", "auditar"] as const;
export type Permiso = (typeof PERMISOS)[number];

export const DESCRIPCION_PERMISOS: Record<Permiso, string> = {
  verificar: "Bandeja, lista de control, observaciones, aprobar",
  emitir: "Generar y firmar el acta y el título",
  registrar: "Remitir al SNIESE y habilitar la entrega",
  auditar: "Bitácora, solo lectura",
};
