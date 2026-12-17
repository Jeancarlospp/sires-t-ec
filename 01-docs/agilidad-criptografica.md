# Agilidad criptográfica

**Pregunta que responde:** si mañana un algoritmo que usamos se vuelve vulnerable (por ejemplo, RSA frente a la computación cuántica, o un ataque nuevo contra SHA-256), ¿cómo lo reemplazamos sin perder los títulos ya emitidos, las contraseñas guardadas ni la bitácora?

**Principio:** todo dato protegido criptográficamente **dice con qué se protegió**. Así conviven datos viejos y nuevos, se verifica cada uno con su algoritmo y se migra de forma gradual, sin una "noche del gran cambio".

## Inventario

| Uso | Algoritmo hoy | Dónde | ¿Dice con qué se protegió? | Cómo se migra | Estado |
|---|---|---|---|---|---|
| Contraseñas | Argon2id (m=19456, t=2, p=1, OWASP) | `lib/identidad/reglas.ts` (`POLITICA_CONTRASENA`), `lib/identidad/index.ts` | **Sí**: formato PHC `$argon2id$v=19$m=…,t=…,p=…$` | Se cambia `POLITICA_CONTRASENA`. En el siguiente ingreso correcto, `requiereRehash` detecta el hash viejo y lo recalcula con la contraseña recién verificada. Nadie tiene que cambiar su contraseña | **Implementado y probado** (`identidad.test.ts`) |
| Documentos, claves de firma y datos personales de `academico` cifrados | AES-256-GCM, IV aleatorio de 12 bytes | `lib/cripto/aes.ts` | **Sí**: el primer byte del paquete es la versión (`1`) | Se agrega la versión `2` con el algoritmo nuevo; `descifrar` elige según el byte. Un proceso de recifrado lee con v1 y guarda con v2 | Formato listo; falta el lector multiversión (ver tareas) |
| Firma de títulos y actas | JWS RS256 con `kid` = certificado | `lib/emision/firma.ts` | **Sí**: la cabecera protegida lleva `alg` y `kid` | Se emite con el algoritmo nuevo (por ejemplo ES256, EdDSA o uno postcuántico como ML-DSA cuando `jose` lo soporte) y un certificado nuevo. La verificación acepta la lista de algoritmos permitidos y usa el `kid` para encontrar la clave. Los títulos viejos siguen verificando con su certificado | Cabecera lista; la verificación fija `algorithms: ["RS256"]` (ver tareas) |
| Huella de documentos | SHA-256 | `lib/emision/firma.ts`, validación pública en `/verificar` | Implícito (64 hex) | Se guarda el algoritmo junto a la huella (`sha256:` / `sha3-256:`) y la consulta pública acepta ambos | Pendiente (ver tareas) |
| Bitácora encadenada | SHA-256 sobre el evento y el hash anterior | `lib/auditoria/cadena.ts` | No | Se agrega una columna `algoritmo` por evento. El primer evento con el algoritmo nuevo encadena con el último hash viejo, y la verificación recorre cada tramo con su algoritmo. Los testigos (SNIESE y Contraloría) conservan las huellas viejas, así que el historial sigue siendo comprobable | Pendiente (ver tareas) |
| Sesión | JWT HS256, secreto `SESSION_SECRET` (≥ 32 caracteres) | `lib/identidad/token.ts` | **Sí**: cabecera `alg` | Se cambia el algoritmo o el secreto: las sesiones abiertas dejan de valer y la gente vuelve a ingresar (vida máxima de 8 horas). No hay datos que migrar | Sin migración necesaria |
| Códigos de un solo uso | HMAC-SHA256 de `sesión:código` | `lib/identidad/reglas.ts` | No hace falta: viven 5 minutos | Se cambia el algoritmo; los códigos pendientes caducan solos | Sin migración necesaria |
| Transporte | TLS en el proxy inverso (fuera de la app) | Despliegue | Negociado por el protocolo | Se actualiza la configuración del servidor: TLS 1.3 y suites permitidas | Configuración de despliegue |

## Cómo se decide un cambio

1. **Alerta**: aviso de vulnerabilidad (NIST, CCN-CERT, ENISA) o fin de vida de un algoritmo.
2. **Inventario**: esta tabla dice dónde está cada algoritmo y qué datos dependen de él.
3. **Convivencia**: se agrega el algoritmo nuevo sin quitar el viejo. Todo lo que se escribe desde ese momento usa el nuevo, y lo viejo se sigue leyendo y verificando.
4. **Migración**: contraseñas al ingresar, archivos con un proceso de recifrado, firmas con nuevos certificados. Los títulos firmados no se re-firman: siguen valiendo con su certificado.
5. **Retiro**: cuando no queda nada con el algoritmo viejo, se quita de la lista de permitidos.

## Qué no hacemos y por qué

- **No dejamos que el cliente elija el algoritmo.** La lista de permitidos la fija el servidor, para que nadie fuerce un algoritmo débil (ataques de degradación, como `alg: none` en JWT).
- **No ciframos dos veces "por si acaso".** Duplicar capas sin una amenaza concreta solo agrega costo y fallos ("no toda seguridad es buena").
