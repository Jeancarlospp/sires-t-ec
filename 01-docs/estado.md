# Estado del sistema

Fuente única de lo que está hecho, lo que falta y cómo comprobarlo. Las tareas detalladas para terminar el sistema están en [tareas-pendientes.md](tareas-pendientes.md); las instrucciones de diapositivas y guion, en [guia-presentacion.md](guia-presentacion.md); el inventario criptográfico, en [agilidad-criptografica.md](agilidad-criptografica.md). **Quien cambie algo del sistema actualiza este archivo en el mismo PR** (AGENTS.md, regla 15).

Última actualización: 2026-12-16, rama `feat/jeancarlo-front`.

## Resumen

| Módulo | Dueño | Estado | Pruebas automáticas |
|---|---|---|---|
| Identidad y acceso (`lib/identidad`, `app/api/auth`, `proxy.ts`) | Jeancarlo | Terminado | `lib/identidad/identidad.test.ts` (17) y `scripts/seguridad/acceso.ts` |
| SNIESE (`lib/sniese`, `app/api/sniese`, `/ente/sniese`) | Jeancarlo | Terminado | `lib/sniese/sniese.test.ts` (9) |
| Frontend (portada, ingreso, graduado, espacio del Ente, validación pública) | Jeancarlo | Terminado | Recorrido E1–E8 en el navegador |
| Contratos, cliente de la API, CI | Jeancarlo | Terminado | `lib/contracts/contratos.test.ts` |
| Trámites, verificación y subsanación | Pablo | Terminado | `lib/tramites/tramites.test.ts` |
| Emisión, firma y entrega | Solano | Terminado | `lib/emision/*.test.ts` |
| Auditoría, archivos y cifrado | Kenned | Terminado | `lib/auditoria`, `lib/archivos`, `lib/cripto` |
| Sistema académico y notificaciones | Andrea | **En curso** | Pendiente |

`pnpm check` en verde: lint, tipos, 99 pruebas (98 pasan, 1 omitida a propósito: la integración de emisión se activa con `SIRES_EMISION_PRUEBA_BD=1`) y build.

## Escenarios de la demo

Comprobados de punta a punta contra la API y la interfaz (plan, sección 10).

| # | Escenario | Resultado |
|---|---|---|
| E1 | Camino feliz: solicitud, revisión, firma con reautenticación, registro SNIESE, entrega y validación pública del PDF | OK, termina en `FINALIZADA` |
| E2 | `est.bruno` sin requisitos; segundo trámite activo | OK: `REQUISITOS_INCUMPLIDOS`, `TRAMITE_ACTIVO_EXISTENTE` |
| E3 | Observación, subsanación e intentos; el quinto va a atención presencial | OK |
| E4 | SNIESE observa, cae y se recupera con un solo registro; entregar sin registro | OK: `REGISTRO_SNIESE_REQUERIDO` |
| E5 | `firmante2` con certificado vencido; `ente.mixto` firma lo que aprobó; firmar sin reautenticar | OK: `CERTIFICADO_INVALIDO`, `SEGREGACION_FUNCIONES_VIOLADA`, 403 |
| E6 | Trámite ajeno, Ente sin OTP, bloqueo al sexto intento, script de acceso | OK: 463/463 rechazos correctos |
| E7 | EICAR y PDF con JavaScript | OK: `ARCHIVO_RECHAZADO` |
| E8 | Bitácora: anclar, alterar, alterar y recalcular, conciliación | OK: detecta la alteración y el título huérfano de `est.hugo` |

## Lo que falta

| Pendiente | Dueño | Mientras tanto |
|---|---|---|
| `GET /api/academico/mis-carreras` y el esquema `academico` con datos reales del simulador | Andrea | El frontend usa el mock (`lib/mocks`) con los datos del seed; el servidor usa el stub de `lib/academico` |
| `GET /api/notificaciones` y `notificaciones.enviar` con aviso en la app y correo a Mailpit | Andrea | El stub no envía nada; el frontend muestra un aviso por trámite con su estado actual |
| Diapositivas y guion en PDF | Andrea, con las de seguridad de Kenned | Seguir [guia-presentacion.md](guia-presentacion.md) |
| Máquina virtual y diagrama de red en Network Notepad | Equipo (plan, sección 12) | — |

Cuando Andrea publique sus rutas, el frontend deja de usar los mocks sin cambiar ninguna página: `conRespaldo` (en `lib/api/cliente.ts`) solo cae al mock si la ruta responde 404.

## Decisiones recientes

- **MFA:** obligatorio para todo el personal (Ente) con un código por correo en cada ingreso; el graduado entra solo con contraseña por decisión del modelo de amenazas (CTL-03: su cuenta no aprueba ni firma). Activarlo para graduados está descrito en [tareas-pendientes.md](tareas-pendientes.md), tarea 3.5.
- **Agilidad criptográfica de contraseñas:** cada hash dice con qué se calculó; si cambia la política (`POLITICA_CONTRASENA`), el hash viejo se recalcula solo en el siguiente ingreso. El resto del inventario y lo que falta: [agilidad-criptografica.md](agilidad-criptografica.md).
- **El ingreso con código no habilita la firma.** Firmar exige pedir un código nuevo desde el panel de emisión ("Enviar código"), vigente 5 minutos (CTL-15).
- **El segundo factor del Ente llega por correo** (Mailpit en local). Con `DEMO_MODE=true` también se acepta `123456` (R-08).
- **La validación pública** (`/verificar`) calcula la huella SHA-256 del PDF en el navegador; solo la huella viaja al servidor y la respuesta no incluye la cédula.
- **Textos de la interfaz en lenguaje de producto**: las pantallas hablan del trámite, no de los controles. Los controles se documentan en el modelo de amenazas y se presentan en la exposición.

## Cómo comprobarlo

```powershell
npx --yes pnpm@12.26.0 db:reset
npx --yes pnpm@12.26.0 dev
npx --yes pnpm@12.26.0 check
npx --yes tsx scripts/seguridad/acceso.ts
```

Cuentas y contraseñas: [README](../README.md#cuentas-de-demo). Códigos del Ente: http://localhost:8025.
