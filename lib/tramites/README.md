# Módulo `tramites` (Pablo)

Implementación real del puerto `PuertoTramites`. Todo cambio de estado pasa por
`tramites.setEstado` (CTL-13) y deja un `ESTADO_CAMBIADO` en la bitácora con
`datos: { de, a, conMotivo }`. La creación se registra con `de: null, a: "ENVIADA"`.

## Rutas

| Ruta | Quién | Cuerpo |
|---|---|---|
| `POST /api/tramites` | Estudiante | `{ carreraId, documentos: [{ tipo, nombre, mime, contenidoBase64 }] }` |
| `GET /api/tramites/mis` | Estudiante | — |
| `GET /api/tramites` | Ente `verificar` | Filtros opcionales `?estado=&carreraId=&codigo=` (bandeja por antigüedad) |
| `GET /api/tramites/:id` | Titular o Ente `verificar` | — |
| `POST /api/tramites/:id/documentos` | Titular o Ente `verificar` | `{ documentos: [...] }` |
| `GET /api/tramites/:id/documentos/:documentoId` | Ente `verificar` | Descarga (con `ARCHIVO_DESCARGADO`) |
| `POST /api/tramites/:id/tomar` | Ente `verificar` | — |
| `PUT /api/tramites/:id/checklist` | Ente `verificar` | `{ items: [{ item, conforme }], cedula? }` |
| `POST /api/tramites/:id/observaciones` | Ente `verificar` | `{ descripcion, documentoId? }` → `OBSERVADA` |
| `POST /api/tramites/:id/reenviar` | Titular | `{ respuestas: [{ observacionId, respuesta, documento? }] }` |
| `POST /api/tramites/:id/aprobar` | Ente `verificar` | — |
| `POST /api/tramites/:id/resolver-atencion` | Ente `verificar` | `{ accion: "reanudar" \\| "cerrar", motivo }` |

`POST /api/tramites/:id/tomar` también hace la transición `ENVIADA → EN_VERIFICACION`
(P2 del flujo), que no tiene ruta propia en el plan.

## Decisiones

- **CTL-07:** `POST /api/tramites` ignora cualquier campo distinto de `carreraId` y
  `documentos`; nombre, cédula, carrera y notas se leen de `academico` en el servidor.
- **RF-35:** el quinto reenvío hace `OBSERVADA → EN_VERIFICACION → ATENCION_PRESENCIAL`
  (dos transiciones legales, cada una con su evento). Reanudar no habilita más reenvíos.
- **CTL-22:** descripción de observaciones y motivo de reanudar/cerrar no se copian a
  los `datos` de la bitácora; solo `conMotivo: true`. El motivo sí queda en el
  historial interno del expediente (RF-36).
- **RF-07 / RN-08:** `tramite_codigo_unique` y el índice parcial `tramite_activo_unico`
  los garantizan en la base, además de las comprobaciones del servicio.
- `listarParaConciliar()` es solo lectura y devuelve `{ tramiteId, estado, aprobadoPor }`.

## Pendiente fuera del alcance del plan

RF-34 (cierre automático a los 30 días sin subsanar) necesita un job programado;
el prototipo no lo ejecuta y no aparece en los escenarios E1–E8.
