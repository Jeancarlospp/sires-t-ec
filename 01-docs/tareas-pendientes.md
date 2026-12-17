# Tareas pendientes para terminar el sistema

Guía para una persona o un agente de IA que retome el trabajo. **Lee antes [AGENTS.md](../AGENTS.md)** (reglas, dueños de carpetas, puertos) y [estado.md](estado.md) (qué está hecho). Al terminar cada tarea, actualiza [estado.md](estado.md) en el mismo cambio (regla 15).

## Cómo trabajar

1. Rama propia desde `main`; commits pequeños con prefijo del módulo (`academico: …`).
2. Antes de terminar: `git merge origin/main` y `npx --yes pnpm@12.26.0 check` en verde. Si tocas la base: `npx --yes pnpm@12.26.0 db:reset`.
3. Cada control de seguridad debe responder a una amenaza del [modelo de amenazas](modelo-amenazas.md). Si agregas uno, regístralo allí.
4. No cambies firmas de puertos (`lib/contracts/puertos.ts`) ni agregues dependencias sin aprobación de Jeancarlo.
5. Solo datos ficticios.

## Prioridad 1: módulo académico y notificaciones (Andrea, en curso)

Hoy `lib/academico/index.ts` y `lib/notificaciones/index.ts` son stubs en memoria. El frontend cae a `lib/mocks` mientras `/api/academico/mis-carreras` y `/api/notificaciones` respondan 404.

### 1.1 `GET /api/academico/mis-carreras`

- Archivo: `app/api/academico/mis-carreras/route.ts`.
- Empieza con `identidad.requireSession(req)`; solo rol `ESTUDIANTE` (si no, `ACCESO_DENEGADO`).
- Responde con el tipo `MisCarreras` de `lib/api/tipos.ts`: datos del estudiante y, por carrera, `cumple` y `pendientes`.
- Datos desde el esquema `academico` (tablas en `lib/academico/schema.ts`, seed en `lib/academico/seed.ts`) con los casos de `lib/contracts/seed.ts`. Por ejemplo, `est.bruno` tiene horas de prácticas pendientes.
- Seguridad: no expone datos de otros estudiantes (AM-01, CTL-06). Errores con `conErrores`. Sin datos personales en logs.
- Prueba: `lib/academico/academico.test.ts`, con un estudiante que cumple, uno que no y un usuario del Ente que recibe 403.

### 1.2 Puerto `academico` real

- Reemplaza el stub por consultas Drizzle al esquema `academico`, **sin cambiar la firma** de `PuertoAcademico`.
- `datosActa` es la fuente de lo que se imprime en el título (CTL-07: nada viene del formulario).

### 1.3 `notificaciones.enviar` y `GET /api/notificaciones`

- `enviar({ usuarioId, tipo, tramiteId })`:
  - Guarda el aviso en el esquema `notificaciones`.
  - Manda un correo a Mailpit (`SMTP_URL`) **sin datos sensibles ni adjuntos** (RF-26): solo "Tu trámite SIR-… cambió de estado; ingresa al portal".
  - Si el correo falla, no rompe el flujo: registra solo el nombre del error.
- `GET /api/notificaciones`:
  - Empieza con `requireSession`.
  - Devuelve solo los avisos del usuario autenticado, con el tipo `Notificacion` de `lib/api/tipos.ts`.
- Prueba: un usuario no ve avisos ajenos.

## Prioridad 2: completar la agilidad criptográfica

Detalle en [agilidad-criptografica.md](agilidad-criptografica.md). Contraseñas ya está hecho.

| Tarea | Dueño | Qué hacer | Prueba |
|---|---|---|---|
| 2.1 Lector multiversión AES | Kenned (`lib/cripto/aes.ts`) | Tabla `versión → algoritmo` y `descifrar` que elige según el primer byte; `cifrar` siempre con la versión vigente | Un paquete v1 se sigue leyendo después de agregar una v2 |
| 2.2 Lista de algoritmos de firma | Solano (`lib/emision/firma.ts`) | `ALGORITMOS_PERMITIDOS = ["RS256", …]` en la verificación; firmar con `ALGORITMO_VIGENTE`; guardar `alg` por certificado | Un JWS RS256 viejo verifica cuando el vigente es otro; `alg: none` se rechaza |
| 2.3 Algoritmo en la huella | Solano y Jeancarlo (`/api/sniese/consulta`) | Guardar `sha256:<hex>` (o una columna `algoritmo`) y aceptar el prefijo en la consulta pública | La consulta acepta la huella vieja y la nueva |
| 2.4 Algoritmo por evento en la bitácora | Kenned (`lib/auditoria/cadena.ts`) | Columna `algoritmo` (por defecto `sha256`); la verificación recalcula cada evento con el suyo | Una cadena con un tramo SHA-256 y otro SHA3-256 verifica íntegra |

## Prioridad 3: endurecer para producción (riesgos aceptados hoy)

| Tarea | Riesgo que cierra | Qué hacer |
|---|---|---|
| 3.1 `DEMO_MODE=false` en producción | R-08 | Sin OTP fijo, sin `/api/sniese/simulador` ni `/api/auditoria/demo/*` (ya responden 404 sin `DEMO_MODE`) |
| 3.2 Contraseñas propias y cambio de contraseña | R-08 | Ruta `POST /api/auth/contrasena` con la contraseña actual y la nueva (mínimo 12 caracteres, que no esté en listas filtradas) |
| 3.3 Límite de peticiones en la validación pública | Enumeración y abuso | Límite por IP en `/api/sniese/consulta` en el proxy inverso; solo si el modelo de amenazas lo justifica |
| 3.4 TLS 1.3 en el proxy inverso | Intercepción | Cookie `Secure` automática cuando `APP_URL` es `https` (ya implementado en `lib/identidad/token.ts`) |
| 3.5 MFA para graduados (opcional) | Robo de la cuenta de un graduado | Hoy el MFA es obligatorio solo para el Ente (CTL-03, decisión del modelo: el graduado no firma ni aprueba). Si el equipo lo decide, se reutiliza el mismo flujo de código por correo: en `lib/identidad/index.ts`, cambiar la condición `esEnte` de `iniciarSesion` (sesión pendiente y envío del código) y la de `requireSession` (que exige `mfa`), y en `components/formulario-ingreso.tsx` el destino tras el código según el rol. Registrar el cambio en CTL-03 |

## Prioridad 4: entregables de la materia

- **Máquina virtual y diagrama de red** en Network Notepad: [plan, sección 12](plan-de-trabajo.md).
- **Diapositivas y guion de la exposición:** sigue [guia-presentacion.md](guia-presentacion.md) al pie de la letra.

## Comprobación final

1. `npx --yes pnpm@12.26.0 db:reset` y `npx --yes pnpm@12.26.0 check` en verde.
2. Con `pnpm dev`, ejecuta `npx --yes tsx scripts/seguridad/acceso.ts`: debe dar 100 % de rechazos correctos. Si agregaste rutas, súmalas a su `CATALOGO`.
3. Recorre los escenarios E1 a E8 del [plan, sección 10](plan-de-trabajo.md).
4. Actualiza [estado.md](estado.md).
