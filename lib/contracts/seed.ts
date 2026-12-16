// Contrato congelado: datos de prueba compartidos (plan 7.5). Solo datos ficticios, sin base de datos.
import type { EstadoTramite } from "./tramite";
import type { Permiso } from "./permisos";

// Solo demo (R-08 del modelo de amenazas): nunca se usan estos valores fuera de la demostración.
export const CONTRASENA_DEMO = "Demo2026!";
export const OTP_DEMO = "123456";

export interface CarreraSeed {
  carreraId: string;
  nombre: string;
  titulo: string;
}

export const CARRERAS: CarreraSeed[] = [
  { carreraId: "SIS", nombre: "Ingeniería en Sistemas", titulo: "Ingeniero/a en Sistemas" },
  { carreraId: "ADM", nombre: "Administración de Empresas", titulo: "Licenciado/a en Administración de Empresas" },
];

export interface EstudianteSeed {
  usuarioId: string;
  estudianteId: string;
  cedula: string;
  nombres: string;
  apellidos: string;
  correo: string;
  carreraId: string;
  pendientes: string[];
}

export const ESTUDIANTES: EstudianteSeed[] = [
  {
    usuarioId: "est.ana", estudianteId: "E-0001", cedula: "1701234567",
    nombres: "Ana María", apellidos: "Paredes Loor", correo: "est.ana@estudiantes.test",
    carreraId: "SIS", pendientes: [],
  },
  {
    usuarioId: "est.bruno", estudianteId: "E-0002", cedula: "0902345677",
    nombres: "Bruno Andrés", apellidos: "Vera Cedeño", correo: "est.bruno@estudiantes.test",
    carreraId: "SIS", pendientes: ["Horas de prácticas preprofesionales (240 de 400)"],
  },
  {
    usuarioId: "est.carla", estudianteId: "E-0003", cedula: "0103456786",
    nombres: "Carla Beatriz", apellidos: "Mora Quizhpe", correo: "est.carla@estudiantes.test",
    carreraId: "ADM", pendientes: [],
  },
  {
    usuarioId: "est.elena", estudianteId: "E-0004", cedula: "1804567897",
    nombres: "Elena Patricia", apellidos: "Salazar Núñez", correo: "est.elena@estudiantes.test",
    carreraId: "SIS", pendientes: [],
  },
  {
    usuarioId: "est.fabian", estudianteId: "E-0005", cedula: "1005678907",
    nombres: "Fabián Eduardo", apellidos: "Cevallos Rivas", correo: "est.fabian@estudiantes.test",
    carreraId: "ADM", pendientes: [],
  },
  {
    usuarioId: "est.gaby", estudianteId: "E-0006", cedula: "2306789013",
    nombres: "Gabriela Alexandra", apellidos: "Tapia Zambrano", correo: "est.gaby@estudiantes.test",
    carreraId: "SIS", pendientes: [],
  },
  {
    usuarioId: "est.hugo", estudianteId: "E-0007", cedula: "0708901236",
    nombres: "Hugo Sebastián", apellidos: "Espinoza Barrera", correo: "est.hugo@estudiantes.test",
    carreraId: "SIS", pendientes: [],
  },
];

export interface CuentaEnteSeed {
  usuarioId: string;
  nombres: string;
  correo: string;
  permisos: Permiso[];
  /** Solo firmantes: estado del certificado de prueba. */
  certificado?: "vigente" | "vencido";
}

export const CUENTAS_ENTE: CuentaEnteSeed[] = [
  { usuarioId: "verificador1", nombres: "Verificador Uno", correo: "verificador1@universidad.test", permisos: ["verificar"] },
  { usuarioId: "firmante1", nombres: "Firmante Uno", correo: "firmante1@universidad.test", permisos: ["emitir"], certificado: "vigente" },
  { usuarioId: "firmante2", nombres: "Firmante Dos", correo: "firmante2@universidad.test", permisos: ["emitir"], certificado: "vencido" },
  { usuarioId: "registro1", nombres: "Registro Uno", correo: "registro1@universidad.test", permisos: ["registrar"] },
  { usuarioId: "auditor1", nombres: "Auditor Uno", correo: "auditor1@universidad.test", permisos: ["auditar"] },
  { usuarioId: "ente.mixto", nombres: "Ente Mixto", correo: "ente.mixto@universidad.test", permisos: ["verificar", "emitir"] },
];

export interface TramiteSeed {
  id: string;
  codigo: string;
  usuarioId: string;
  estudianteId: string;
  carreraId: string;
  estado: EstadoTramite;
  intentos: number;
  aprobadoPor: string | null;
}

export const TRAMITES_INICIALES: TramiteSeed[] = [
  {
    id: "00000000-0000-4000-8000-000000000001", codigo: "SIR-2026-000001",
    usuarioId: "est.carla", estudianteId: "E-0003", carreraId: "ADM",
    estado: "ENVIADA", intentos: 1, aprobadoPor: null,
  },
  {
    id: "00000000-0000-4000-8000-000000000002", codigo: "SIR-2026-000002",
    usuarioId: "est.elena", estudianteId: "E-0004", carreraId: "SIS",
    estado: "EN_VERIFICACION", intentos: 4, aprobadoPor: null,
  },
  {
    id: "00000000-0000-4000-8000-000000000003", codigo: "SIR-2026-000003",
    usuarioId: "est.fabian", estudianteId: "E-0005", carreraId: "ADM",
    estado: "TITULO_EMITIDO", intentos: 1, aprobadoPor: "verificador1",
  },
  {
    id: "00000000-0000-4000-8000-000000000004", codigo: "SIR-2026-000004",
    usuarioId: "est.gaby", estudianteId: "E-0006", carreraId: "SIS",
    estado: "APROBADA", intentos: 1, aprobadoPor: "ente.mixto",
  },
  // Trámite cerrado y nunca aprobado: lo usa el título huérfano de la conciliación (E8);
  // ningún flujo de la demo puede aprobarlo.
  {
    id: "00000000-0000-4000-8000-000000000005", codigo: "SIR-2026-000005",
    usuarioId: "est.hugo", estudianteId: "E-0007", carreraId: "SIS",
    estado: "CERRADA", intentos: 1, aprobadoPor: null,
  },
];
