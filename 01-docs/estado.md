# Estado del sistema

Fuente única de lo que está hecho, lo que falta y cómo comprobarlo. Las tareas detalladas para terminar el sistema están en [tareas-pendientes.md](tareas-pendientes.md); las instrucciones de diapositivas y guion, en [guia-presentacion.md](guia-presentacion.md); el inventario criptográfico, en [agilidad-criptografica.md](agilidad-criptografica.md). **Quien cambie algo del sistema actualiza este archivo en el mismo PR** (AGENTS.md, regla 15).

Última actualización: 2026-12-16, rama `feat/solano-emision`.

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
| Sistema académico y notificaciones (`lib/academico`, `lib/notificaciones` y sus rutas en `app/api`) | Andrea | Terminado | `lib/academico/*.test.ts` y `lib/notificaciones/*.test.ts`; las de integración requieren `DATABASE_URL` |

`pnpm check` en verde: lint, tipos, 115 pruebas con la base sembrada y las variables de `.env` (114 pasan, 1 omitida a propósito: la integración de emisión se activa con `SIRES_EMISION_PRUEBA_BD=1`) y build. Con `SIRES_EMISION_PRUEBA_BD=1` y Mailpit, la integración de emisión comprueba que el titular recibe una sola notificación en la aplicación y un solo correo por cada hito.

## Escenarios de la demo

Comprobados de punta a punta contra la API y la interfaz (plan, sección 10).

| # | Escenario | Resultado |
|---|---|---|
| E1 | Camino feliz: solicitud, revisión, firma con reautenticación, registro SNIESE, entrega y validación pública del PDF | OK, termina en `FINALIZADA`. El titular recibe avisos en la app y por correo al emitirse el título y al habilitarse la entrega. |
| E2 | `est.bruno` sin requisitos; segundo trámite activo | OK: `REQUISITOS_INCUMPLIDOS`, `TRAMITE_ACTIVO_EXISTENTE` |
| E3 | Observación, subsanación e intentos; el quinto va a atención presencial | OK |
| E4 | SNIESE observa, cae y se recupera con un solo registro; entregar sin registro | OK: `REGISTRO_SNIESE_REQUERIDO` |
| E5 | `firmante2` con certificado vencido; `ente.mixto` firma lo que aprobó; firmar sin reautenticar | OK: `CERTIFICADO_INVALIDO`, `SEGREGACION_FUNCIONES_VIOLADA`, 403 |
| E6 | Trámite ajeno, Ente sin OTP, bloqueo al sexto intento, script de acceso | OK: 478/478 rechazos correctos |
| E7 | EICAR y PDF con JavaScript | OK: `ARCHIVO_RECHAZADO` |
| E8 | Bitácora: anclar, alterar, alterar y recalcular, conciliación | OK: detecta la alteración y el título huérfano de `est.hugo` |

## Lo que falta

| Pendiente | Dueño | Mientras tanto |
|---|---|---|
| Avisar cuando el SNIESE observa el título (RF-26) | Jeancarlo | La observación se ve en el expediente |
| Llamar a `POST /api/notificaciones/leidas` al abrir los avisos | Jeancarlo | El contador de avisos no baja |
| Máquina virtual y diagrama de red en Network Notepad | Equipo (plan, sección 12) | — |

Las rutas de académico y notificaciones ya responden, así que el frontend dejó de usar sus mocks sin cambiar ninguna página: `conRespaldo` (en `lib/api/cliente.ts`) solo cae al mock si la ruta responde 404.

Exposición: [diapositivas](presentacion/pitch-sires-t-ec.pdf) y [guion](presentacion/guion-sires-t-ec.pdf) en PDF. El guion reparte los turnos y la prueba del flujo.

## Decisiones recientes

- **Requisitos calculados:** el sistema académico simulado evalúa notas y horas en cada consulta; no guarda un campo "cumple". Si falta un requisito, `academico.datosActa` se niega a entregar los datos del acta (RN-01).
- **Datos personales cifrados en el esquema `academico`:** cédula, nombres, apellidos y correo, atados al id de su titular (CTL-21).
- **Un fallo del correo no detiene el trámite:** el aviso queda guardado en la aplicación y en el registro del servidor solo se escribe el nombre del error.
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
