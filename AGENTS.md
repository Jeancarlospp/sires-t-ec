# AGENTS.md: guía para personas y agentes de IA

Lee esto antes de tocar código.

SIRES-T EC es un sistema web universitario (Ecuador) para emitir y dar seguimiento a títulos: solicitud, verificación, emisión y firma, registro en el SNIESE simulado y entrega. Es un prototipo del equipo de 6 personas; todo queda en una bitácora encadenada.

- Plan de trabajo (fuente de verdad): [01-docs/plan-de-trabajo.md](01-docs/plan-de-trabajo.md)
- Estado del sistema (hecho, pendiente y cómo probarlo): [01-docs/estado.md](01-docs/estado.md)
- Tareas para terminar el sistema (para personas o agentes): [01-docs/tareas-pendientes.md](01-docs/tareas-pendientes.md)
- Diapositivas y guion de la exposición: [01-docs/guia-presentacion.md](01-docs/guia-presentacion.md). Si te piden diapositivas o el guion, sigue esa guía
- Agilidad criptográfica: [01-docs/agilidad-criptografica.md](01-docs/agilidad-criptografica.md)
- Modelo de amenazas (controles CTL-xx): [01-docs/modelo-amenazas.md](01-docs/modelo-amenazas.md)
- Requisitos: [01-docs/requisitos.md](01-docs/requisitos.md)

Stack: Next.js 16 (App Router, TypeScript), shadcn/ui, Route Handlers, Drizzle ORM, PostgreSQL 17 y Mailpit en Docker, pnpm y Node 22 LTS.

## Comandos

| Comando | Qué hace |
|---|---|
| `pnpm dev` | App en http://localhost:3000 |
| `pnpm build` / `pnpm start` | Build de producción / servirlo |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | `next typegen && tsc --noEmit` |
| `pnpm test` | `tsx --test "lib/**/*.test.ts"` |
| `pnpm check` | lint + typecheck + test + build. **Debe estar en verde antes de abrir un PR** |
| `pnpm db:up` | Levanta PostgreSQL (127.0.0.1:5434) y Mailpit (SMTP 1025, web 8025) |
| `pnpm db:push` | Aplica los `schema.ts` con Drizzle y luego `lib/*/sql/*.sql` |
| `pnpm db:seed` | Carga `lib/contracts/seed.ts` y el `seed.ts` de cada módulo |
| `pnpm db:reset` | Crea `.env` desde `.env.example` si no existe, borra volúmenes, levanta, aplica esquemas, carga datos y vacía `storage/` y los correos de Mailpit |
| `pnpm demo` | `db:reset` y la app también en Docker (como en el diagrama de red) |

## Dueños de carpetas

Cada persona escribe solo en sus carpetas (plan, sección 3). Los archivos compartidos son de Jeancarlo.

| Persona | Rama | Carpetas y archivos propios |
|---|---|---|
| Jeancarlo | `feat/jeancarlo-front` | `app/layout.tsx`, `app/(publico)/**`, `app/(estudiante)/**`, `app/ente/layout.tsx`, `app/ente/page.tsx`, `app/ente/ingresar/**`, `components/**`, `lib/api/**`, `lib/mocks/**`, `lib/contracts/**`, `lib/db/index.ts`, `package.json`, `pnpm-lock.yaml`, `docker-compose.yml`, `drizzle.config.ts`, `scripts/db/**`, `.github/**`, `README.md`, `AGENTS.md`, `proxy.ts`, `app/api/auth/**`, `app/api/sniese/**`, `lib/identidad/**`, `lib/sniese/**`, `app/ente/sniese/**` |
| Pablo | `feat/pablo-tramites` | `app/api/tramites/**`, `lib/tramites/**`, `app/ente/bandeja/**`, `app/ente/tramites/**` |
| Solano | `feat/solano-emision` | `app/api/emision/**`, `app/api/entrega/**`, `lib/emision/**`, `lib/entrega/**`, `app/ente/emision/**` |
| Andrea | `feat/andrea-academico` | `app/api/academico/**`, `app/api/notificaciones/**`, `lib/academico/**`, `lib/notificaciones/**`, `01-docs/presentacion/**`, `01-docs/red/**` |
| Kenned | `feat/kenned-seguridad` | `app/api/auditoria/**`, `lib/auditoria/**`, `lib/archivos/**`, `lib/cripto/**`, `app/ente/auditoria/**`, `scripts/seguridad/**`, `01-docs/modelo-amenazas.md` |

Cada módulo tiene `lib/<módulo>/index.ts` (puerto público), `schema.ts` (tablas en su propio esquema de PostgreSQL) y `seed.ts`.

## Las 15 reglas de trabajo

1. **Puertos, no atajos.** Un módulo usa a otro solo con `import { tramites } from "@/lib/tramites"`. Nunca lee tablas ajenas.
2. **Contratos congelados** desde las 16:30. Lo que falte se pide a Jeancarlo. Nunca se renombra ni se borra nada de `lib/contracts`.
3. **El stub nunca desaparece.** Si un módulo no llega, su stub sigue respondiendo.
4. **Mismo formato en todas las rutas.** Entrada validada con Zod; error con `apiError()` que devuelve `{ error: { codigo, mensaje } }`.
5. **Autorización en el servidor.** Toda ruta privada empieza con `identidad.requireSession(req, permisos)` y comprueba la relación con el trámite.
6. **Todo deja rastro.** Cada acción que cambia algo llama a `audit.emit`, y también cada consulta o descarga de un expediente por el Ente. Solo identificadores, sin datos personales.
7. **Seguridad con justificación.** Cada control responde a una amenaza del modelo de amenazas; si no está ahí, se consulta con Kenned.
8. **Los archivos pasan por `archivos.guardar`.** Nadie escribe en disco directamente.
9. **Las páginas no tocan la base.** Leen datos de la API; ninguna importa `lib/db`.
10. **Sin dependencias nuevas** fuera de las de la Fase 0, salvo aprobación de Jeancarlo.
11. **Antes de abrir un PR:** `git merge origin/main` y `pnpm check` en verde.
12. **Commits pequeños** con prefijo del módulo: `tramites: control de intentos`.
13. **Solo datos ficticios.**
14. **Si usas un agente de IA,** que lea primero este archivo.
15. **La documentación cambia con el código.** Todo PR que cambie algo del sistema actualiza en el mismo PR [01-docs/estado.md](01-docs/estado.md) y, si aplica, el README, el plan (endpoints, puertos) o el modelo de amenazas (controles).

## Puertos entre módulos

Detalle y firmas completas: plan, sección 7.3. Hoy cada puerto es un **stub en memoria** (`lib/<módulo>/index.ts`) que devuelve datos válidos. Su dueño lo reemplaza por la implementación real **sin cambiar la firma**.

| Función | Dueño |
|---|---|
| `audit.emit({ tramiteId?, tipo, actorId, resultado, origen, datos? })`, `audit.huellaActual()` | Kenned |
| `archivos.guardar({ contenido, nombre, mime, propietarioId })`, `archivos.leer(archivoId)` | Kenned |
| `cripto.cifrar(datos)`, `cripto.descifrar(datos)` | Kenned |
| `identidad.requireSession(req, permisos?)`, `identidad.reautenticacionVigente(sesion)` | Jeancarlo |
| `sniese.remitir`, `sniese.estado`, `sniese.huellasRecibidas`, `sniese.listarParaConciliar` | Jeancarlo |
| `academico.estudiante`, `academico.requisitos`, `academico.datosActa` | Andrea |
| `notificaciones.enviar({ usuarioId, tipo, tramiteId })` | Andrea |
| `tramites.crear`, `get`, `setEstado`, `datosVerificados`, `aprobadoPor`, `listarParaConciliar` | Pablo |
| `emision.documentosDe`, `verificarIntegridad`, `listarParaConciliar` | Solano |
| `hoy()` (en `lib/contracts/fecha.ts`) | Jeancarlo |

## Reglas de seguridad obligatorias

Cada una responde a una amenaza del [modelo de amenazas](01-docs/modelo-amenazas.md).

- Valida toda entrada con Zod y lee el cuerpo con `leerCuerpo` (`lib/contracts/http.ts`).
- `identidad.requireSession` va **al inicio** de toda ruta privada; luego comprueba también la relación de la persona con el trámite (titular o Ente con el permiso adecuado).
- `audit.emit` en cada cambio y en cada consulta o descarga de un expediente por el Ente.
- En los logs y en `datos` de la bitácora, **solo identificadores**: nunca cédulas, nombres, correos ni contenido de documentos.
- Los archivos se guardan **solo** con `archivos.guardar`.
- Prohibido `dangerouslySetInnerHTML` y SQL armado con texto (usa Drizzle o consultas parametrizadas).
- Las respuestas de error usan `apiError`/`conErrores`: nunca devuelven pila ni SQL.
- No agregues controles de seguridad sin una amenaza del modelo que los justifique; consulta a Kenned.

## Convención de la bitácora

La conciliación de Kenned cruza trámites, títulos y registros SNIESE contra la bitácora. Si no sigues esto, marcará el trámite como alterado por fuera de la aplicación.

- **Todo cambio de estado de un trámite, incluida la creación**, llama a `audit.emit` con `tipo: EVENTOS.ESTADO_CAMBIADO` (`"tramite.estado_cambiado"`), `datos: { de, a }` y el `actorId` de quien lo hizo.
- **Cada firma** llama a `audit.emit` con `tipo: EVENTOS.TITULO_FIRMADO` (`"emision.titulo_firmado"`) y el `actorId` del firmante.
- Los nombres de evento salen de `EVENTOS` en `lib/contracts/eventos.ts`; no escribas cadenas a mano.

## Notas de Next.js 16

- `proxy.ts` sustituye a `middleware.ts` (es de Jeancarlo).
- Los `params` de las rutas son una **Promise**: `const { id } = await params`.
- Antes de usar una API de Next, lee la guía correspondiente en `node_modules/next/dist/docs/`.

## Identidad

La identidad es real en `pnpm dev` y en `pnpm demo`: contraseña con Argon2id, bloqueo temporal, OTP para el Ente y sesión en cookie `httpOnly` firmada (CTL-01 a CTL-04). Las credenciales de prueba están en el README. Con `DEMO_MODE=true` el OTP de prueba también se acepta además del código enviado por correo (R-08).

## Para agentes de IA

- No toques archivos fuera de las carpetas de la persona a la que ayudas (tabla de dueños), ni `lib/contracts`.
- No cambies firmas de puertos ni agregues dependencias.
- Corre `pnpm check` antes de proponer un PR.
- Actualiza `01-docs/estado.md` (y el resto de la documentación que corresponda) en el mismo cambio.
- No hagas commit ni push sin que la persona lo pida.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
