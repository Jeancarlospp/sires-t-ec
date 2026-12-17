# Plan de trabajo: prototipo SIRES-T EC (entrega hoy 22:59)

| Campo | Valor |
|---|---|
| Versión | 2.0 |
| Fecha | Miércoles 16 de diciembre de 2026 |
| Base | [requisitos.md](requisitos.md) v0.5 |
| Entrega oficial | **Hoy, 22:59** |
| Meta interna | **Código terminado y mergeado a las 20:59.** De 21:00 a 22:45 se instala la máquina virtual y se hace el diagrama de red en Network Notepad; a las 22:45 se entrega |

## 1. Resumen y decisiones

El equipo entrega hoy un **prototipo funcional** de SIRES-T EC. Recorre el proceso principal: solicitud, verificación con observaciones, emisión y firma, registro en el SNIESE simulado y entrega. Todo queda en una bitácora encadenada y lo protegen controles de seguridad demostrables.

Hay menos de 6 horas de desarrollo, así que el alcance es el **mínimo que demuestra el proceso y la seguridad** (sección 11). Cada persona trabaja en su rama y en sus carpetas, contra contratos congelados y stubs que ya devuelven datos válidos, para que nadie espere a nadie fuera de las ventanas de merge. **Jeancarlo es el único que mergea a `main`.**

| Persona | Rama | Responsabilidad |
|---|---|---|
| Jeancarlo | `feat/jeancarlo-front` | Integración (Fase 0, contratos, merges, conflictos) el frontend del estudiante y del Ente, identidad (login, MFA, bloqueo, sesiones y permisos) y registro en el SNIESE simulado; a las 21:00, la máquina virtual y el diagrama de red |
| Pablo | `feat/pablo-tramites` | Trámite y sus estados, solicitud, verificación, observaciones, subsanación e intentos |
| Solano | `feat/solano-emision` | Acta y título en PDF, número, hash, firma simulada, entrega |
| Andrea | `feat/andrea-academico` | Sistema académico simulado, notificaciones y presentación |
| Kenned | `feat/kenned-seguridad` | Auditoría (bitácora encadenada con anclaje en terceros y conciliación de títulos), archivos cifrados y analizados, modelo de amenazas MITRE ATT&CK y pruebas de acceso. Presenta E8 y la parte de seguridad |

| Tema | Decisión |
|---|---|
| Stack | Next.js 16 (App Router, TypeScript) y shadcn/ui; backend en Route Handlers; Drizzle ORM. El mismo que en ANT |
| Entorno | Node 22 LTS y pnpm fijados en el repo; PostgreSQL 17 en Docker (puerto **5434**, para no chocar con ANT); para la demo, la app también corre en Docker, que es lo que se dibuja en el diagrama de red |
| Correo | **Mailpit** en Docker (`localhost:8025`). Nada sale a internet |
| Sistemas externos | Sistema académico y SNIESE simulados, cada uno detrás de un puerto intercambiable (RNF-23). El SNIESE tiene modos `registrar`, `observar` y `caido` (RF-37) |
| Firma electrónica | Simulada: cada firmante tiene un par de claves RSA (generado en el seed) y un "certificado" con vigencia y estado de revocación. Se firma el SHA-256 del PDF con `jose`. Se rechazan certificados vencidos o revocados (RF-14). Objetivo real: PAdES con FirmaEC |
| Análisis de archivos | Dentro de la app: tipo real por *magic bytes* (PDF, JPG, PNG), máximo 5 MB, firma EICAR y PDF con JavaScript. Objetivo real: ClamAV |
| Roles | Dos roles (Estudiante y Ente Universitario); los permisos del Ente se **separan por función** (sección 4), a propuesta del modelo de amenazas |
| Fuera de alcance hoy | FirmaEC, ClamAV, SNIESE real, reportes, entrega física, retención automática, reloj de demo. Se mencionan en la presentación como trabajo futuro |
| Datos | Solo ficticios, desde `lib/contracts/seed.ts` |
| OTP de demo | `123456` |
| Contraseña de demo | `Demo2026!` en todas las cuentas del seed |

## 2. Problemas que resolvemos

| Problema | Qué hace el prototipo | Dueño | Demo |
|---|---|---|---|
| El estudiante no sabe en qué etapa está su título | Línea de tiempo con estado y siguiente paso; aviso en la app y por correo | Jeancarlo, Andrea | E1 |
| Solicitudes de quien no cumple requisitos | Datos precargados del sistema académico; bloqueo con motivo (RN-01, RN-08) | Pablo, Andrea | E2 |
| Observaciones sin fin | Observaciones por documento, subsanación y máximo 5 intentos | Pablo | E3 |
| Títulos entregados sin registro | El SNIESE simulado registra u observa; sin registro no hay entrega (RN-05) | Jeancarlo, Solano | E1, E4 |
| Emisión o alteración fraudulenta de títulos | Firma con certificado y reautenticación MFA, hash de cada documento, separación de funciones | Solano, Jeancarlo | E5 |
| Acceso indebido a datos personales | Autorización por trámite en el servidor, MFA del Ente, bloqueo por intentos | Jeancarlo, Kenned | E6 |
| Archivos maliciosos | Análisis antes de aceptar el archivo | Kenned | E7 |
| Nadie puede probar quién hizo qué | Bitácora encadenada sin edición ni borrado, con huella anclada en el SNIESE y la Contraloría | Kenned | E8 |
| Títulos que no siguieron el proceso (emitidos sin aprobación, entregados sin registro, cambiados directo en la base) | Conciliación que cruza trámites, títulos, registros SNIESE y bitácora, y marca las diferencias | Kenned | E8 |

## 3. Reglas de trabajo y carpetas

Cada persona escribe solo en sus carpetas. Los archivos compartidos son de Jeancarlo.

| Persona | Carpetas y archivos propios |
|---|---|
| Jeancarlo | `app/layout.tsx`, `app/(publico)/**`, `app/(estudiante)/**`, `app/ente/layout.tsx`, `app/ente/page.tsx`, `app/ente/ingresar/**`, `components/**`, `lib/api/**`, `lib/mocks/**`, `lib/contracts/**`, `lib/db/index.ts`, `package.json`, `pnpm-lock.yaml`, `docker-compose.yml`, `drizzle.config.ts`, `scripts/db/**`, `.github/**`, `README.md`, `AGENTS.md`, `proxy.ts`, `app/api/auth/**`, `app/api/sniese/**`, `lib/identidad/**`, `lib/sniese/**`, `app/ente/sniese/**` |
| Pablo | `app/api/tramites/**`, `lib/tramites/**`, `app/ente/bandeja/**`, `app/ente/tramites/**` |
| Solano | `app/api/emision/**`, `app/api/entrega/**`, `lib/emision/**`, `lib/entrega/**`, `app/ente/emision/**` |
| Andrea | `app/api/academico/**`, `app/api/notificaciones/**`, `lib/academico/**`, `lib/notificaciones/**`, `01-docs/presentacion/**`, `01-docs/red/**` |
| Kenned | `app/api/auditoria/**`, `lib/auditoria/**`, `lib/archivos/**`, `lib/cripto/**`, `app/ente/auditoria/**`, `scripts/seguridad/**`, `01-docs/modelo-amenazas.md` |

Cada módulo tiene `lib/<módulo>/index.ts` (puerto público), `schema.ts` (tablas en su propio esquema de PostgreSQL) y `seed.ts`.

1. **Puertos, no atajos.** Un módulo usa a otro solo con `import { tramites } from "@/lib/tramites"`. Nunca lee tablas ajenas.
2. **Contratos congelados desde las 16:30.** Lo que falte se pide a Jeancarlo en el grupo. Nunca se renombra ni se borra nada de `lib/contracts`.
3. **El stub nunca desaparece.** Si un módulo no llega, su stub sigue respondiendo y la demo no se cae.
4. **Mismo formato en todas las rutas.** Entrada validada con Zod; error con `apiError()` → `{ error: { codigo, mensaje } }`.
5. **Autorización en el servidor.** Toda ruta privada empieza con `identidad.requireSession(req, permisos)` y comprueba la relación con el trámite (RNF-06).
6. **Todo deja rastro.** Cada acción que cambia algo llama a `audit.emit`, y también cada consulta o descarga de un expediente por parte del Ente. Sin datos personales en claro: solo identificadores.
7. **Seguridad con justificación.** Cada control de seguridad responde a una amenaza del [modelo de amenazas](modelo-amenazas.md). Antes de agregar uno que no esté ahí, se consulta con Kenned. Nada de `dangerouslySetInnerHTML` ni SQL armado con texto.
8. **Los archivos pasan por `archivos.guardar`.** Nadie escribe en disco directamente.
9. **Las páginas no tocan la base.** Leen datos de la API; ninguna importa `lib/db`.
10. **No hay dependencias nuevas** fuera de las de la Fase 0, salvo que Jeancarlo lo apruebe.
11. **Antes de abrir un PR:** `git merge origin/main` y `pnpm check` en verde.
12. **Commits pequeños** con prefijo del módulo: `tramites: control de intentos`.
13. **Solo datos ficticios.**
14. **Si usas un agente de IA,** que lea primero `AGENTS.md`.

## 4. Roles y separación de funciones

El modelo de amenazas detecta que con un solo rol, una persona podría crear una cuenta, aprobar y firmar un título fraudulento (MITRE ATT&CK T1136, T1098, T1565.001). Se mantiene el rol único, pero cada cuenta del Ente tiene **permisos**:

| Permiso | Permite |
|---|---|
| `verificar` | Bandeja, lista de control, observaciones, aprobar |
| `emitir` | Generar y firmar el acta y el título |
| `registrar` | Remitir al SNIESE y habilitar la entrega |
| `auditar` | Bitácora, solo lectura |

| Regla | Error |
|---|---|
| Quien aprobó un trámite no puede firmar su título | `SEGREGACION_FUNCIONES_VIOLADA` |
| Firmar exige reautenticación con OTP en los últimos 5 minutos | `REAUTENTICACION_REQUERIDA` |

**Cuentas del seed:** `verificador1`, `firmante1` (certificado vigente), `firmante2` (certificado vencido), `registro1`, `auditor1` y `ente.mixto` (verificar y emitir, para demostrar la separación).

## 5. Cronograma de hoy

Hora de Ecuador.

| Hora | Jeancarlo | Equipo |
|---|---|---|
| 15:30–16:30 | **Fase 0:** repo, Docker, contratos, stubs y CI | Instalar Docker y Node 22, leer este plan. **Kenned:** borrador del modelo de amenazas |
| 16:30 | **`main` listo, contratos congelados.** Todos: clonar, `pnpm db:reset`, `pnpm dev`, crear su rama | |
| 16:30–18:00 | **Bloque 1:** kit de UI, ingreso, solicitud | **Bloque 1:** lógica central de cada módulo |
| 18:00–18:20 | **Merge 1** (en orden), `db:reset` y `check` | `git merge origin/main` y seguir |
| 18:20–19:50 | **Bloque 2:** expediente, subsanación, entrega | **Bloque 2:** reglas, paneles y puertos reales |
| 19:50 | **Congelamiento.** PR final de cada persona; desde aquí solo se corrigen errores | |
| 19:50–20:20 | **Merge final:** mocks apagados, prueba de humo | Disponibles; cada uno corrige su PR si se revierte |
| 20:20–20:59 | **QA cruzado E1–E8**, correcciones y etiqueta `v1.0-entrega` | Andrea cierra la presentación |
| 21:00–22:45 | **Máquina virtual y diagrama de red en Network Notepad** (sección 12) | Jeancarlo |
| 22:45–22:59 | **Entrega** | Andrea |

**Orden de merge:** Kenned, Andrea, Pablo, Solano y al final Jeancarlo.

Si a las 18:00 alguien no tiene nada que mergear, se salta en el Merge 1 y entra en el final. Si a las 19:50 algo no funciona, se deja su stub y se pasa al QA: **las 20:59 no se mueven.**

## 6. Docker y base de datos

**Preparación de cada persona (antes de las 16:30):**

1. Docker Desktop (en Windows con WSL2) funcionando: `docker run hello-world`.
2. Node 22 LTS y `corepack enable`.
3. Cuando Jeancarlo avise: clonar, `pnpm install`, copiar `.env.example` a `.env`, `pnpm db:reset`, `pnpm dev` y abrir `localhost:3000`.
4. Crear tu rama desde `main` y subirla.

Si Docker no levanta, avisa ya. El respaldo es una base gratis en Neon o Supabase cambiando solo `DATABASE_URL` (los correos se ven en la consola).

| Comando | Qué hace |
|---|---|
| `pnpm db:up` | Levanta PostgreSQL (5434) y Mailpit (SMTP 1025, web 8025) |
| `pnpm db:push` | Aplica los `schema.ts` con Drizzle y luego los `.sql` de `lib/*/sql/` (triggers) |
| `pnpm db:seed` | Carga `lib/contracts/seed.ts` y el `seed.ts` de cada módulo |
| `pnpm db:reset` | Borra volúmenes, levanta, aplica esquemas, carga datos, vacía `storage/` y borra los correos de Mailpit (si no, las huellas ancladas de una base anterior darían falsas alarmas de fraude) |
| `pnpm dev` | App en `localhost:3000` |
| `pnpm check` | Lint, tipos, pruebas y build |
| `pnpm demo` | `db:reset` y luego `docker compose --profile app up --build`: base, correo y app en contenedores, como en el diagrama de red |

| Tema | Decisión |
|---|---|
| Contenedores | `db` (`postgres:17`), `mail` (`axllent/mailpit`) y `app` (Next.js con `output: "standalone"`, perfil `app`), en la red `sires-net` con IP fijas. La base y Mailpit se publican solo en `127.0.0.1`. Detalle en la sección 12 |
| Esquemas | `identidad`, `academico`, `tramites`, `emision`, `sniese`, `notificaciones` y `auditoria` |
| Archivos | En `storage/`, **siempre cifrados** con AES-256-GCM; la base guarda el id, el SHA-256 y los metadatos |
| Migraciones | No se suben. Jeancarlo corre `pnpm db:reset` después de cada merge |
| Variables (`.env.example`) | `DATABASE_URL=postgres://sires:sires@localhost:5434/sires`, `SESSION_SECRET`, `ARCHIVOS_KEY`, `CONTRALORIA_CORREO=contraloria@control.test` (testigo externo de la bitácora), `MAILPIT_API=http://localhost:8025` (en Docker, `http://mail:8025`), `DEMO_MODE=true` (habilita las rutas de demo), `DEMO_FECHA=2026-12-16`, `SMTP_URL=smtp://localhost:1025`, `APP_URL=http://localhost:3000`, `NEXT_PUBLIC_USE_MOCKS=true` |

Reglas que garantiza la base:

- **Trámites (Pablo):** un solo trámite activo por estudiante y carrera (RN-08); código único (RF-07).
- **Emisión (Solano):** número de título único (RF-15); documentos firmados sin `UPDATE` (RN-09).
- **SNIESE (Jeancarlo):** clave de idempotencia por trámite; un solo registro por título (RNF-20).
- **Auditoría (Kenned):** trigger que rechaza `UPDATE` y `DELETE`; cada fila guarda el hash de la anterior (RNF-08). La huella se ancla fuera de la base (CTL-19 del modelo de amenazas).

## 7. Contratos compartidos

Jeancarlo los deja en `lib/contracts/` a las 16:30 con un stub por módulo. Desde ahí quedan congelados.

### 7.1 Estados del trámite

Solo Pablo implementa `tramites.setEstado`, que rechaza con `TRANSICION_INVALIDA` todo lo que no esté en esta tabla (sección 4.4 de los requisitos).

```ts
// lib/contracts/tramite.ts
export const ESTADOS = [
  "ENVIADA", "EN_VERIFICACION", "OBSERVADA", "ATENCION_PRESENCIAL", "CERRADA",
  "APROBADA", "TITULO_EMITIDO", "REMITIDA_SNIESE", "OBSERVADA_SNIESE",
  "REGISTRADA", "LISTA_PARA_ENTREGA", "ENTREGADA", "FINALIZADA",
] as const;
export type EstadoTramite = (typeof ESTADOS)[number];

export const TRANSICIONES: Record<EstadoTramite, EstadoTramite[]> = {
  ENVIADA: ["EN_VERIFICACION"],                                      // Pablo
  EN_VERIFICACION: ["OBSERVADA", "APROBADA", "ATENCION_PRESENCIAL"], // Pablo
  OBSERVADA: ["EN_VERIFICACION", "CERRADA"],                         // Pablo
  ATENCION_PRESENCIAL: ["EN_VERIFICACION", "CERRADA"],               // Pablo
  APROBADA: ["TITULO_EMITIDO"],                                      // Solano
  TITULO_EMITIDO: ["REMITIDA_SNIESE"],                               // Jeancarlo
  REMITIDA_SNIESE: ["OBSERVADA_SNIESE", "REGISTRADA"],               // Jeancarlo
  OBSERVADA_SNIESE: ["REMITIDA_SNIESE"],                             // Jeancarlo
  REGISTRADA: ["LISTA_PARA_ENTREGA"],                                // Jeancarlo
  LISTA_PARA_ENTREGA: ["ENTREGADA"],                                 // Solano
  ENTREGADA: ["FINALIZADA"],                                         // Solano
  FINALIZADA: [],
  CERRADA: [],
};
```

### 7.2 Errores

```ts
// lib/contracts/errores.ts
export const CODIGOS = {
  VALIDACION_INVALIDA: 400, IDENTIFICACION_INVALIDA: 400, ARCHIVO_RECHAZADO: 400,
  NO_AUTENTICADO: 401, CREDENCIALES_INVALIDAS: 401, OTP_INVALIDO: 401,
  ACCESO_DENEGADO: 403, MFA_REQUERIDO: 403, REAUTENTICACION_REQUERIDA: 403,
  RECURSO_NO_ENCONTRADO: 404,
  TRANSICION_INVALIDA: 409, REQUISITOS_INCUMPLIDOS: 409, TRAMITE_ACTIVO_EXISTENTE: 409,
  OBSERVACIONES_PENDIENTES: 409, INTENTOS_AGOTADOS: 409, CHECKLIST_INCOMPLETO: 409,
  CERTIFICADO_INVALIDO: 409, REGISTRO_SNIESE_REQUERIDO: 409,
  SEGREGACION_FUNCIONES_VIOLADA: 409, DOCUMENTO_INMUTABLE: 409,
  CUENTA_BLOQUEADA: 423, SNIESE_NO_DISPONIBLE: 503,
} as const;
export type CodigoError = keyof typeof CODIGOS;

export class ErrorDominio extends Error {
  constructor(public codigo: CodigoError, mensaje: string) { super(mensaje); }
}
export const apiError = (codigo: CodigoError, mensaje: string) =>
  Response.json({ error: { codigo, mensaje } }, { status: CODIGOS[codigo] });
// conErrores(handler): envuelve una ruta y convierte ErrorDominio y ZodError en apiError
```

### 7.3 Puertos entre módulos

| Función | Dueño | La usan |
|---|---|---|
| `audit.emit({ tramiteId?, tipo, actorId, resultado, origen, datos? })` | Kenned | Todos |
| `audit.huellaActual()` → `{ secuencia, hash }` | Kenned | Jeancarlo (la incluye en cada remisión al SNIESE) |
| `archivos.guardar({ contenido, nombre, mime, propietarioId })` → `{ archivoId, sha256 }`; `archivos.leer(archivoId)` | Kenned | Pablo, Solano |
| `cripto.cifrar(datos)` y `cripto.descifrar(datos)` (AES-256-GCM) | Kenned | Solano (claves privadas de firma, CTL-16) |
| `identidad.requireSession(req, permisos?)` → `Sesion { usuarioId, rol, permisos, mfa }`; `identidad.reautenticacionVigente(sesion)` | Jeancarlo | Todas las rutas; Solano |
| `academico.estudiante(usuarioId)`; `academico.requisitos(estudianteId, carreraId)` → `{ cumple, pendientes[] }`; `academico.datosActa(estudianteId, carreraId)` | Andrea | Pablo, Solano |
| `tramites.crear`, `tramites.get`, `tramites.setEstado(id, estado, actorId, motivo?)`, `tramites.datosVerificados(id)`, `tramites.aprobadoPor(id)`; `tramites.listarParaConciliar()` → `[{ tramiteId, estado, aprobadoPor? }]` (solo lectura) | Pablo | Todos; Kenned (conciliación) |
| `emision.documentosDe(tramiteId)`; `emision.verificarIntegridad(documentoId)`; `emision.listarParaConciliar()` → `[{ tramiteId, numeroTitulo, firmadoPor, entregado }]` (solo lectura) | Solano | Jeancarlo, Jeancarlo; Kenned (conciliación) |
| `sniese.remitir(tramiteId, actorId)`; `sniese.estado(tramiteId)` → `{ numeroRegistro?, fechaRegistro?, pendiente }`; `sniese.huellasRecibidas()` → `[{ secuencia, hash, recibidaEn }]` (las que guardó el simulador); `sniese.listarParaConciliar()` → `[{ tramiteId, numeroRegistro? }]` (solo lectura) | Jeancarlo | Solano; Kenned (verificador y conciliación) |
| `notificaciones.enviar({ usuarioId, tipo, tramiteId })` (sin datos sensibles ni adjuntos, RF-26) | Andrea | Pablo, Jeancarlo, Solano |
| `hoy()` | Jeancarlo en `lib/contracts` | Todos |

### 7.4 Endpoints

| Módulo | Endpoints |
|---|---|
| Identidad (Jeancarlo) | `POST /api/auth/login`, `POST /api/auth/otp`, `POST /api/auth/reautenticar`, `GET /api/auth/me`, `POST /api/auth/logout` |
| SNIESE (Jeancarlo) | `GET /api/sniese` (panel), `POST /api/sniese/remitir`, `GET /api/sniese/:tramiteId`, `POST /api/sniese/simulador` (`{ modo }`, solo con `DEMO_MODE`), `POST /api/sniese/procesar`, `GET /api/sniese/consulta?sha256=` (pública, validación de títulos) |
| Trámites (Pablo) | `POST /api/tramites`, `GET /api/tramites/mis`, `GET /api/tramites/:id`, `POST /api/tramites/:id/documentos`, `GET /api/tramites` (bandeja), `POST /api/tramites/:id/tomar`, `PUT /api/tramites/:id/checklist`, `POST /api/tramites/:id/observaciones`, `POST /api/tramites/:id/aprobar`, `POST /api/tramites/:id/reenviar` |
| Emisión y entrega (Solano) | `POST /api/emision/:tramiteId`, `POST /api/emision/documentos/:id/firmar`, `GET /api/emision/documentos/:id`, `GET /api/emision/documentos/:id/integridad`, `POST /api/entrega/:tramiteId/habilitar`, `POST /api/entrega/:tramiteId/confirmar` |
| Académico y notificaciones (Andrea) | `GET /api/academico/mis-carreras`, `GET /api/notificaciones`, `POST /api/notificaciones/leidas` |
| Auditoría (Kenned) | `GET /api/auditoria/eventos?tramiteId=`, `GET /api/auditoria/verificar`, `POST /api/auditoria/anclar` (cierre del día), `GET /api/auditoria/conciliacion`, `POST /api/auditoria/demo/alterar` (`{ modo: "simple" | "recalcular" }`) |

### 7.5 Datos de prueba

| Estudiante | Situación inicial | Escenario |
|---|---|---|
| `est.ana` | Carrera y requisitos aprobados, sin trámite | E1, camino feliz |
| `est.bruno` | Le faltan horas de prácticas | E2, `REQUISITOS_INCUMPLIDOS` |
| `est.carla` | Trámite `ENVIADA` con un documento ilegible | E3, observación y subsanación |
| `est.elena` | Trámite `EN_VERIFICACION` con 4 intentos usados | E3, quinto intento → `ATENCION_PRESENCIAL` |
| `est.fabian` | Trámite `TITULO_EMITIDO` | E4, SNIESE observa o cae |
| `est.gaby` | Trámite `APROBADA` por `ente.mixto` | E5, separación de funciones |
| `est.hugo` | Trámite `CERRADA`, nunca aprobado, con el título huérfano | E8, conciliación |

Además: las cuentas del Ente de la sección 4 y 2 carreras. Para la conciliación, el `seed.ts` de Solano incluye **un título "huérfano"** en el trámite de `est.hugo`: firmado y numerado, pero cuyo trámite (`CERRADA`) nunca fue aprobado. Va en un trámite propio y en estado final para que ningún flujo de la demo lo apruebe por accidente. Simula un título insertado por una puerta trasera; la conciliación debe marcarlo (como la atención sin turno que se sembró en la ANT).

## 8. Responsabilidades por persona

### Jeancarlo: integración y frontend

**Fase 0 (15:30–16:30), en este orden.** Es la tarea más urgente del día: nadie puede empezar hasta que termine.

1. `pnpm create next-app@latest` en la raíz del repo (TypeScript, ESLint, Tailwind, App Router, alias `@/*`). `.nvmrc` con `22`. `01-docs/` se queda donde está.
2. `pnpm dlx shadcn@latest init` y `button card input input-otp label select dialog table tabs badge alert sonner checkbox textarea separator`.
3. Instalar `zod jose react-hook-form @hookform/resolvers date-fns lucide-react drizzle-orm postgres @node-rs/argon2 pdf-lib nodemailer` y, como desarrollo, `drizzle-kit tsx @types/nodemailer`.
4. `docker-compose.yml` con `db`, `mail` y `app` en la red `sires-net` con las IP de la sección 12.5, `Dockerfile` (Next.js standalone), `drizzle.config.ts`, `lib/db/index.ts`, `scripts/db/` y los scripts de la sección 6.
5. Contratos en `lib/contracts/`: `tramite.ts`, `errores.ts`, esquemas Zod, `puertos.ts`, `fecha.ts`, `permisos.ts` y `seed.ts`.
6. En cada carpeta de módulo: `index.ts` con datos fijos, `schema.ts` con su `pgSchema` y `seed.ts` vacío. Un `proxy.ts` que deja pasar todo (luego es de Jeancarlo).
7. `AGENTS.md` con dueños, puertos y reglas; `README.md` con los comandos; CI con install, lint, tipos y build.
8. En `next.config.ts`, los encabezados `X-Frame-Options: DENY` y `X-Content-Type-Options: nosniff` en todas las rutas (CTL-12). `.env` en `.gitignore` y `.env.example` sin valores reales (CTL-25). `conErrores()` nunca devuelve la pila ni el SQL (CTL-05).
9. Subir `main`, protegerlo, invitar al equipo y avisar "main listo".

| Bloque | Entregables |
|---|---|
| 1 | Componentes `EstadoBadge`, `Timeline`, `ErrorAlert`, `DocumentoUpload`. Cliente `lib/api/` con mocks. Páginas `/ingresar`, `/inicio` (mis trámites) y `/tramite/nuevo` (precarga, documentos, aviso de privacidad). `app/ente/layout.tsx` con menú por permiso y `/ente/ingresar` con OTP |
| 2 | `/tramite/[id]`: estado, siguiente paso, línea de tiempo, observaciones e intentos restantes, reenviar, descargar título y confirmar recepción. Notificaciones en la app |

**Listo cuando:** `est.ana` hace todo su recorrido sin abrir la consola.

### Jeancarlo: identidad, acceso y SNIESE

| Bloque | Entregables |
|---|---|
| 1 | Login con cédula y contraseña (Argon2id, RNF-03). El login responde lo mismo si la cédula no existe o si la contraseña es incorrecta (CTL-05). El Ente además pasa un OTP que vence a los 5 minutos y admite 3 intentos; sin él, `MFA_REQUERIDO` (RNF-04). Bloqueo **temporal** tras 5 fallos durante 15 minutos (RNF-05). Sesión en cookie `httpOnly`, `SameSite=Lax`, firmada con `jose`, nueva en cada inicio de sesión e invalidada al salir (CTL-04). Registrar `login_fallido`, `otp_fallido` y `cuenta_bloqueada` en la bitácora. `identidad.requireSession`, `reautenticacionVigente` y `proxy.ts` que exige sesión en `/ente/*` y `/api/*` salvo login. Usuarios del seed |
| 2 | Puerto `RegistroSniese` con adaptador `simulador` (RNF-23). `sniese.remitir` valida campos, agrega a los datos la huella de la bitácora (`audit.huellaActual()`), guarda constancia y encola con clave de idempotencia. El simulador guarda la huella recibida y la expone con `sniese.huellasRecibidas()` (CTL-19). El simulador responde según su modo: registra (número y fecha), observa (motivo) o está caído; todo dice "SIMULADO". `POST /api/sniese/procesar` reintenta la cola sin duplicar. Con registro, pasa a `REGISTRADA` y `LISTA_PARA_ENTREGA`. Panel `/ente/sniese` con envíos y selector de modo |

**También:** `sniese.listarParaConciliar()` de solo lectura para la conciliación de Kenned.

**Listo cuando:** sin OTP no entra nadie del Ente, el sexto intento se bloquea, y con el simulador caído el envío queda en cola y se registra una sola vez al levantarlo.

### Pablo: trámites, verificación y subsanación

Su primera tarea es `tramites.setEstado`, porque todos lo llaman.

| Bloque | Entregables |
|---|---|
| 1 | `tramites.setEstado` con `TRANSICIONES`, historial y `audit.emit`. `POST /api/tramites`: recibe solo el id de la carrera y los documentos; los datos personales y académicos se leen de `academico` en el servidor, nunca del formulario (CTL-07). Comprueba RN-01 con `academico.requisitos` y RN-08, asigna código único, `ENVIADA`. Cada consulta o descarga de un expediente por el Ente llama a `audit.emit` (CTL-20). Carga de documentos con `archivos.guardar`. `GET /api/tramites/:id` solo para el titular o el Ente (`ACCESO_DENEGADO`, RF-02). Validación de cédula (RF-09) |
| 2 | Bandeja por antigüedad (RF-08). Tomar trámite. Lista de control: no se aprueba con ítems pendientes (RF-10). Observaciones por documento (RF-11). Reenvío con todas respondidas (RF-12); al quinto intento no conforme, `ATENCION_PRESENCIAL` (RF-35). Paneles `/ente/bandeja` y `/ente/tramites/[id]` |

**También:** `tramites.listarParaConciliar()` de solo lectura para la conciliación de Kenned. Su `seed.ts` **no** emite eventos de los trámites iniciales: esa historia la escribe el seed de auditoría (`lib/auditoria/historial.ts`), para que la bitácora y los datos cuenten lo mismo. **Convención de la bitácora:** todo cambio de estado, incluida la creación del trámite, llama a `audit.emit` con `tipo: EVENTOS.ESTADO_CAMBIADO` (`"tramite.estado_cambiado"`) y `datos: { de: "<ESTADO ANTERIOR>", a: "<ESTADO>" }`, y con el `actorId` de quien lo hizo. Sin esto, la conciliación marca el trámite como cambiado por fuera de la aplicación.

**Listo cuando:** un trámite va de `ENVIADA` a `APROBADA` pasando por una observación, y el quinto intento de `est.elena` termina en atención presencial.

### Solano: emisión, firma y entrega

| Bloque | Entregables |
|---|---|
| 1 | Acta consolidada (con RN-03, desde `academico.datosActa`) y título en PDF con `pdf-lib` (RF-13). Número de título único (RF-15). SHA-256 de cada PDF (RF-16). `emision.verificarIntegridad`. Documentos firmados inmutables (RN-09) |
| 2 | Firma: claves RSA y certificados de prueba en el seed, con la clave privada guardada cifrada con `cripto.cifrar` (CTL-16); se firma el SHA-256 con `jose`. Exige reautenticación, certificado vigente y no revocado (`CERTIFICADO_INVALIDO`), y que el firmante no sea quien aprobó (`SEGREGACION_FUNCIONES_VIOLADA`). Con todo firmado, `TITULO_EMITIDO`. Entrega: habilitar solo con registro (`REGISTRO_SNIESE_REQUERIDO`, RN-05); confirmar → `FINALIZADA`. Panel `/ente/emision` |

**También:** `emision.listarParaConciliar()` de solo lectura (solo la versión vigente de cada título) y el título huérfano en su `seed.ts` (sección 7.5), insertado **sin** llamar a `audit.emit` (y en general su `seed.ts` no emite eventos: la historia inicial la escribe el seed de auditoría). **Convención de la bitácora:** cada firma llama a `audit.emit` con `tipo: EVENTOS.TITULO_FIRMADO` (`"emision.titulo_firmado"`) y el `actorId` del firmante. El número de título termina en un correlativo (`TIT-2026-000001`) para que la conciliación detecte saltos.

**Listo cuando:** `firmante1` firma, `firmante2` y `ente.mixto` son rechazados, un PDF modificado falla la integridad y no se entrega sin registro.

### Andrea: sistema académico, notificaciones y presentación

Sus módulos no están en el camino crítico: si se atrasan, los stubs responden.

| Bloque | Entregables |
|---|---|
| 1 | Simulador académico (esquema `academico`): estudiantes, carreras, calificaciones, prácticas y requisitos, con los casos de la sección 7.5. `academico.requisitos`, `academico.datosActa` y `GET /api/academico/mis-carreras` (RF-05) |
| 2 | `notificaciones.enviar`: aviso en la app y correo a Mailpit, sin datos sensibles ni adjuntos (RF-26) |
| 20:20 | Presentación corta (6 a 8 diapositivas): problema, arquitectura, seguridad, demo y trabajo futuro. **Las diapositivas de seguridad las hace y las presenta Kenned** (modelo de amenazas, controles justificados, bitácora y conciliación); Andrea las integra |

### Kenned: seguridad y auditoría

La misma parte que en la ANT (bitácora encadenada, huella en un tercero, conciliación), adaptada a títulos. El antifraude de la ANT no se repite: aquí no hay turnos escasos ni bots que lo justifiquen (modelo de amenazas, sección 8). Todos llaman a `audit.emit` y `archivos.guardar`, así que sus versiones simples van primero.

| Bloque | Entregables |
|---|---|
| Fase 0 | Borrador corto de `01-docs/modelo-amenazas.md` con MITRE ATT&CK: activos, atacantes, técnicas por paso del flujo y mitigaciones enlazadas con RF y RNF (RNF-14) |
| 1 | Primeros 20 minutos: `audit.emit` y `archivos.guardar` funcionando. Luego la bitácora (RF-29): usuario, acción, fecha, origen y resultado, sin datos personales en claro, con `prevHash` y `hash` SHA-256 del JSON canónico, `audit.huellaActual()`, y trigger que rechaza `UPDATE` y `DELETE` (RNF-08). `lib/cripto` con AES-256-GCM e IV aleatorio (RNF-02). Análisis en `archivos.guardar`: *magic bytes*, tamaño, EICAR, PDF cifrados y PDF con `/JavaScript`, `/JS`, `/Launch`, `/EmbeddedFile`, `/RichMedia` o `/XFA`, también escritos en hexadecimal o escondidos en `/ObjStm` → `ARCHIVO_RECHAZADO` (RNF-07) |
| 2 | **Anclaje (CTL-19):** `POST /api/auditoria/anclar` envía la huella del cierre del día por correo a `CONTRALORIA_CORREO` y registra el anclaje como evento. `GET /api/auditoria/verificar` recalcula la cadena, dice si está íntegra o en qué evento se rompe, y la compara con las huellas de los terceros: las de la Contraloría leídas de la API de Mailpit y las del SNIESE con `sniese.huellasRecibidas()`; si no coinciden, registra `anclaje_no_coincide` y lo muestra como posible fraude. `POST /api/auditoria/demo/alterar` en dos modos: `simple` (cambia un evento) y `recalcular` (cambia un evento y recalcula toda la cadena); solo existe con `DEMO_MODE=true`, exige el permiso `auditar` y queda registrado (CTL-18). Panel `/ente/auditoria`. `scripts/seguridad/acceso.ts`: cada ruta sin sesión (401), con permiso equivocado (403) y con el trámite de otro estudiante (403) (RNF-06) |
| 2b (deseable, después del anclaje) | **Conciliación** (`GET /api/auditoria/conciliacion`): cruza `tramites`, `emision` y `sniese` con la bitácora y marca (1) título firmado sin aprobación previa de otra persona, (2) título entregado sin registro en el SNIESE, (3) saltos o duplicados en la numeración de títulos, y (4) trámite cuyo estado no coincide con su último evento en la bitácora. Cada diferencia se registra como `conciliacion_diferencia`. Se muestra en el panel `/ente/auditoria` |
| 20:20 | Diapositivas de seguridad y ensayo de E8, que presenta Kenned |

**Listo cuando:** la conciliación marca el título huérfano del seed, la cadena detecta un evento alterado, una cadena alterada y recalculada se detecta por no coincidir con la huella anclada, EICAR se rechaza y el script de acceso da 100 % de rechazos.

## 9. Merges

Jeancarlo mergea solo en las ventanas del cronograma y en el orden **Kenned, Andrea, Pablo, Solano, Jeancarlo**.

1. CI en verde y `git merge origin/main` hecho por el dueño antes de abrir el PR.
2. Merge con commit, sin squash, para poder revertir.
3. Después de cada PR: `pnpm install`, `pnpm db:reset` y `pnpm check`.
4. Si algo falla, `git revert -m 1 <commit del merge>` y avisar al dueño. Lo corrige quien lo escribió.
5. Al terminar, avisar "main actualizado". Todos hacen `git merge origin/main` y `pnpm db:reset`.

| Conflicto probable | Cómo resolverlo |
|---|---|
| `pnpm-lock.yaml` | Quedarse con `main` y correr `pnpm install` |
| `package.json` | Unir las listas a mano |
| `lib/contracts/**` | Unir ambas versiones; si alguien renombró algo, se devuelve el PR |
| Archivo en carpeta ajena | Devolver el PR |

## 10. Guion de demo y QA cruzado (20:20–20:59)

Cada escenario lo prueba alguien que no lo programó. En la demo, **Kenned presenta E8 y la parte de seguridad**.

| # | Escenario | Qué se muestra | Lo prueba |
|---|---|---|---|
| E1 | Camino feliz | `est.ana` solicita con datos precargados; `verificador1` aprueba; `firmante1` reautentica y firma; `registro1` remite y el SNIESE registra; se entrega y Ana confirma. Correos en Mailpit | Kenned |
| E2 | Sin requisitos | `est.bruno` recibe el motivo; Ana intenta un segundo trámite y recibe `TRAMITE_ACTIVO_EXISTENTE` | Solano |
| E3 | Observación e intentos | `est.carla` recibe una observación, subsana y pasa; el quinto intento de `est.elena` termina en `ATENCION_PRESENCIAL` | Jeancarlo |
| E4 | SNIESE observa y cae | Con "observar", `est.fabian` vuelve con observaciones, se corrige y se reenvía; con "caído" queda en cola y al levantarlo hay un solo registro. Entregar sin registro da `REGISTRO_SNIESE_REQUERIDO` | Pablo |
| E5 | Firma y separación | `firmante2` → `CERTIFICADO_INVALIDO`; `ente.mixto` firma lo que aprobó → `SEGREGACION_FUNCIONES_VIOLADA`; un PDF modificado falla la integridad | Andrea |
| E6 | Acceso indebido | Ana pide el trámite de Carla → 403; `verificador1` sin OTP no entra; el sexto intento se bloquea; script de acceso | Jeancarlo |
| E7 | Archivo malicioso | EICAR y PDF con JavaScript → `ARCHIVO_RECHAZADO` | Jeancarlo |
| E8 | Bitácora | En `/ente/auditoria`, `auditor1`: (1) **ancla** la huella en la Contraloría ("Cerrar el día") y verifica: íntegra y coincide con los testigos. (2) "Alterar un evento" (cambia quién aprobó el trámite de Fabián): la cadena se rompe en ese evento. (3) `pnpm db:reset`, anclar otra vez, "Alterar y recalcular": la cadena parece íntegra, pero no coincide con la huella anclada y se marca posible fraude interno. (4) La conciliación muestra el título huérfano de `est.hugo` (firmado sin aprobación ni evento de firma). La alerta queda registrada en la misma bitácora | Pablo |

**Antes del congelamiento (19:50), cada persona revisa:** sin errores en consola, sin `console.log` con datos personales, su `seed.ts` carga en una base vacía, y sus rutas llaman a `requireSession` y `audit.emit`.

## 11. Qué recortar si hay atraso

A las 18:00 (Merge 1) se revisa el avance. Si hay atraso, se recorta de abajo hacia arriba. **Nunca se recorta E1 ni la bitácora.**

| Prioridad | Qué entra |
|---|---|
| Imprescindible | E1 completo; observación y subsanación; SNIESE que registra; entrega solo con registro; firma con hash; bitácora con verificación; autorización por trámite y MFA |
| Importante | Intentos y atención presencial; SNIESE observa y cae; análisis de archivos; separación de funciones; correo en Mailpit; script de acceso |
| Deseable | Demo de alteración de la bitácora; panel de auditoría; conciliación de títulos; lista de control completa; presentación con capa de ATT&CK Navigator |

| Riesgo | Mitigación |
|---|---|
| La Fase 0 se pasa de las 16:30 | Mientras tanto, cada uno escribe su lógica en archivos sueltos de su carpeta y la conecta al llegar `main` |
| Docker no levanta en una laptop | Base en Neon o Supabase cambiando `DATABASE_URL` |
| Un módulo no llega | Su stub sigue respondiendo y se explica en la demo |
| Un PR rompe el build | CI obligatorio y revert del PR completo |
| La VM tarda más de lo previsto | Las IP y los puertos ya están definidos (sección 12). Si a las 21:45 la VM no está lista, Jeancarlo empieza el borrador del diagrama en draw.io o en papel y luego solo lo pasa a Network Notepad |
| El diagrama muestra algo que no existe | Regla de la sección 12: solo se dibuja lo que está en `docker-compose.yml` y se comprueba con `docker network inspect` |

## 12. Virtualización y Network Notepad (21:00–22:45)

La máquina virtual sirve **solo para ejecutar la versión modificada de Network Notepad** que entrega el docente. El entregable es el **diagrama de red del sistema con sus IPs y puertos**.

**Regla del docente: todo lo que aparezca en el diagrama debe estar implementado.** Por eso el diagrama muestra exactamente lo que levanta `docker-compose.yml`, ni más ni menos: no se dibujan firewall, DMZ, VPN, proxy ni servidores que no existen. Las IP no son inventadas: Docker las asigna fijas porque así se configuran en el `docker-compose.yml`.

### 12.1 Tareas

| Hora | Qué | Quién |
|---|---|---|
| 21:00–21:45 | Crear la VM (VirtualBox o Hyper-V), instalar el sistema y la versión de Network Notepad del docente. Comprobar que abre y guarda. Mientras se instala, levantar `pnpm demo` en el host y anotar la IP de la laptop con `ipconfig` | Jeancarlo |
| 21:45–22:30 | Dibujar el diagrama con las tablas 12.2 y 12.3 | Jeancarlo |
| 22:30–22:45 | Comprobar el diagrama contra el sistema real (12.4) y exportar o capturar | Jeancarlo |
| 22:45–22:59 | Entrega | Andrea |

### 12.2 Direccionamiento

El sistema corre en **una sola máquina (la laptop de la demo)** con Docker. Los tres contenedores están en una red bridge propia, `sires-net`, con IP fijas.

| Equipo | Red | IP | Puertos que escucha | Publicado en el host |
|---|---|---|---|---|
| Laptop de la demo (host Docker) | LAN o wifi del aula | La que muestre `ipconfig` (se anota el día de la demo) | 3000/TCP (publicado) | — |
| Puerta de enlace de `sires-net` (el propio host) | `sires-net` 172.28.0.0/24 | 172.28.0.1 | — | — |
| `app`: SIRES-T EC (Next.js), con los simuladores del sistema académico y del SNIESE dentro | `sires-net` | 172.28.0.10 | 3000/TCP (HTTP) | `0.0.0.0:3000` |
| `db`: PostgreSQL 17 | `sires-net` | 172.28.0.20 | 5432/TCP | `127.0.0.1:5434` (solo desde la propia laptop) |
| `mail`: Mailpit | `sires-net` | 172.28.0.30 | 1025/TCP (SMTP), 8025/TCP (web) | `127.0.0.1:1025` y `127.0.0.1:8025` |
| Navegador del estudiante o del Ente | Misma LAN, o la propia laptop | Cualquiera | — | — |

Hay tres volúmenes de Docker: los documentos cifrados en `app` (`/app/storage`), los datos de PostgreSQL en `db` y los correos de Mailpit en `mail` (`/data`, para que la huella anclada en la Contraloría no se pierda al reiniciar). No son equipos de red: se dibujan como almacenamiento conectado a su contenedor o se anotan junto a él.

### 12.3 Conexiones

Cada flecha del diagrama es una fila de esta tabla.

| # | Origen | Destino | Puerto | Para qué |
|---|---|---|---|---|
| C1 | Navegador | Laptop (IP de `ipconfig`) | 3000/TCP | Estudiantes y Ente usan el sistema |
| C2 | Laptop | `app` 172.28.0.10 | 3000/TCP | Docker reenvía el puerto publicado al contenedor |
| C3 | `app` 172.28.0.10 | `db` 172.28.0.20 | 5432/TCP | Datos (por nombre de servicio `db`) |
| C4 | `app` 172.28.0.10 | `mail` 172.28.0.30 | 1025/TCP | Envío de notificaciones (RF-26) |
| C5 | Navegador en la propia laptop | `mail` (127.0.0.1:8025) | 8025/TCP | Ver los correos enviados durante la demo |
| C6 | `app` 172.28.0.10 | `mail` 172.28.0.30 | 8025/TCP (API HTTP de Mailpit) | El verificador de la bitácora lee las huellas que se enviaron a la Contraloría |

**Control de seguridad que sí está implementado y se puede marcar en el diagrama:** la base de datos y Mailpit se publican solo en `127.0.0.1`, así que desde otra máquina de la red no se alcanzan; lo único expuesto a la LAN es la aplicación en el puerto 3000. Esto es reducción de la superficie de ataque frente a MITRE ATT&CK T1190 y T1133 (servicios remotos expuestos), mitigación M1035 (limitar el acceso a recursos por la red).

**Lo que no se dibuja porque no está implementado:** firewall dedicado, TLS/HTTPS, proxy inverso, VPN, servidor de respaldos y monitoreo. Si el docente pregunta, se mencionan como trabajo futuro, no como parte del diagrama.

### 12.4 Comprobar que el diagrama coincide con lo implementado

Con `pnpm demo` levantado:

```powershell
docker network inspect sires-net --format "{{range .Containers}}{{.Name}} {{.IPv4Address}}{{println}}{{end}}"
```

```powershell
docker compose ps
```

El primer comando debe mostrar `sires-app`, `sires-db` y `sires-mail` (los contenedores de `app`, `db` y `mail`) con las IP de la tabla 12.2, y el segundo, los puertos publicados. Si algo no coincide, se corrige el diagrama, no el sistema.

### 12.5 Lo que esto exige en la Fase 0 (Jeancarlo)

El `docker-compose.yml` debe incluir los tres servicios con estas IP. Fragmento de referencia:

```yaml
services:
  db:
    image: postgres:17
    ports: ["127.0.0.1:5434:5432"]
    networks: { sires-net: { ipv4_address: 172.28.0.20 } }
  mail:
    image: axllent/mailpit
    ports: ["127.0.0.1:1025:1025", "127.0.0.1:8025:8025"]
    networks: { sires-net: { ipv4_address: 172.28.0.30 } }
  app:
    build: .
    profiles: ["app"]
    ports: ["3000:3000"]
    environment:
      DATABASE_URL: postgres://sires:sires@db:5432/sires
      SMTP_URL: smtp://mail:1025
    volumes: ["storage:/app/storage"]
    depends_on: [db, mail]
    networks: { sires-net: { ipv4_address: 172.28.0.10 } }
networks:
  sires-net:
    ipam: { config: [{ subnet: 172.28.0.0/24, gateway: 172.28.0.1 }] }
volumes:
  storage:
```
