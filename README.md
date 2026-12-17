# SIRES-T EC

Prototipo de un sistema web universitario (Ecuador) para la emisión y el seguimiento de títulos: solicitud, verificación con observaciones, emisión y firma, registro en el SNIESE simulado y entrega. Todo queda en una bitácora encadenada protegida por controles de seguridad demostrables. Entrega: 16 de diciembre de 2026, 22:59.

Stack: Next.js 16 (App Router, TypeScript), shadcn/ui, Route Handlers, Drizzle ORM, PostgreSQL 17 y Mailpit en Docker.

## Requisitos

- Docker Desktop con WSL2 funcionando (`docker run hello-world`).
- Node 22 LTS.
- `corepack enable` (instala la versión de pnpm fijada en `package.json`).

## Primer arranque

```powershell
corepack enable
```

```powershell
pnpm install
```

```powershell
pnpm db:reset
```

```powershell
pnpm dev
```

Luego abre http://localhost:3000.

`pnpm db:reset` crea `.env` desde `.env.example` (con secretos aleatorios) si no existe. Repítelo después de cada `git merge origin/main`.

## Comandos

| Comando | Qué hace |
|---|---|
| `pnpm dev` | App en http://localhost:3000 |
| `pnpm build` / `pnpm start` | Build de producción / servirlo |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | Tipos (`next typegen && tsc --noEmit`) |
| `pnpm test` | Pruebas de `lib/**/*.test.ts` |
| `pnpm check` | lint + typecheck + test + build. Debe estar en verde antes de abrir un PR |
| `pnpm db:up` | Levanta PostgreSQL y Mailpit |
| `pnpm db:push` | Aplica los esquemas de Drizzle y los `.sql` de `lib/*/sql/` |
| `pnpm db:seed` | Carga los datos de demo |
| `pnpm db:reset` | Borra volúmenes, levanta, aplica esquemas, carga datos y vacía `storage/` y Mailpit |
| `pnpm demo` | `db:reset` y la app también en Docker, como en el diagrama de red |

## Servicios y puertos

| Servicio | Dirección |
|---|---|
| App (Next.js) | http://localhost:3000 |
| PostgreSQL 17 | `127.0.0.1:5434` |
| Mailpit (web) | http://localhost:8025 |
| Mailpit (SMTP) | `127.0.0.1:1025` |

La base y Mailpit se publican solo en `127.0.0.1`: desde otra máquina solo se alcanza la app.

## Cuentas de demo

**Solo datos ficticios de demo.** No uses estas credenciales ni datos reales en ningún otro sitio.

- Contraseña de todas las cuentas: `Demo2026!`
- Código OTP (cuentas del Ente): `123456`

| Cuenta | Rol | Para qué |
|---|---|---|
| `est.ana` | Estudiante | Camino feliz (E1); sin trámite |
| `est.bruno` | Estudiante | Le faltan horas de prácticas (E2) |
| `est.carla` | Estudiante | Trámite con documento ilegible (E3) |
| `est.elena` | Estudiante | 4 intentos usados; el quinto va a atención presencial (E3) |
| `est.fabian` | Estudiante | Trámite `TITULO_EMITIDO`; SNIESE observa o cae (E4) |
| `est.gaby` | Estudiante | Trámite aprobado por `ente.mixto` (E5) |
| `est.hugo` | Estudiante | Trámite `CERRADA` nunca aprobado; su título huérfano es el que la conciliación debe marcar (E8) |
| `verificador1` | Ente: `verificar` | Bandeja, observaciones, aprobar |
| `firmante1` | Ente: `emitir` | Firma, certificado vigente |
| `firmante2` | Ente: `emitir` | Certificado vencido |
| `registro1` | Ente: `registrar` | Remitir al SNIESE y habilitar entrega |
| `auditor1` | Ente: `auditar` | Bitácora, solo lectura |
| `ente.mixto` | Ente: `verificar` y `emitir` | Demuestra la separación de funciones |

**Segundo factor del Ente:** al ingresar se envía un código de 6 dígitos al correo de la cuenta (visible en Mailpit, http://localhost:8025). Con `DEMO_MODE=true` también se acepta el OTP de prueba.

Escenarios E1 a E8: [plan, sección 10](01-docs/plan-de-trabajo.md). Datos de prueba: sección 7.5.

## Flujo de trabajo

Una rama por persona, y cada quien escribe solo en sus carpetas (tabla de dueños en [AGENTS.md](AGENTS.md)).

| Persona | Rama |
|---|---|
| Jeancarlo | `feat/jeancarlo-front` |
| Pablo | `feat/pablo-tramites` |
| Solano | `feat/solano-emision` |
| Andrea | `feat/andrea-academico` |
| Kenned | `feat/kenned-seguridad` |

1. Trabaja en tu rama con commits pequeños y prefijo del módulo (`tramites: control de intentos`).
2. Antes del PR: `git merge origin/main`, `pnpm check` en verde y `01-docs/estado.md` actualizado.
3. Abre el PR contra `main` con la plantilla.
4. **Solo Jeancarlo mergea a `main`**, en las ventanas del cronograma y en este orden: Kenned, Andrea, Pablo, Solano y Jeancarlo (plan, sección 9). Después de cada merge: `pnpm install`, `pnpm db:reset` y `pnpm check`.

## Documentación

- [Estado del sistema](01-docs/estado.md): qué está hecho, qué falta y cómo probarlo
- [Tareas pendientes](01-docs/tareas-pendientes.md): guía para terminar el sistema
- [Guía de la presentación](01-docs/guia-presentacion.md): diapositivas y guion
- [Agilidad criptográfica](01-docs/agilidad-criptografica.md)
- [Plan de trabajo](01-docs/plan-de-trabajo.md)
- [Modelo de amenazas](01-docs/modelo-amenazas.md)
- [Requisitos](01-docs/requisitos.md)
- [AGENTS.md](AGENTS.md): reglas para personas y agentes de IA
